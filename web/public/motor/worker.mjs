// Worker del motor compartido: carga Pyodide + IfcOpenShell en un hilo aparte.
// Todo ocurre en el navegador del usuario; los modelos y matrices nunca salen de su equipo.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.mjs";

let py = null;
let motor = null;
let carpetas = 0;
const base = new URL("./", self.location.href);
const avisar = (paso, detalle = "") => self.postMessage({ tipo: "progreso", paso, detalle });

async function iniciar() {
  if (motor) return JSON.parse(motor.info());
  const manifest = await (await fetch(new URL("manifest.json", base))).json();
  avisar("python", `Pyodide ${manifest.pyodide}`);
  py = await loadPyodide({ indexURL: `https://cdn.jsdelivr.net/pyodide/v${manifest.pyodide}/full/` });

  avisar("paquetes", manifest.paquetes_pyodide.join(", "));
  await py.loadPackage(manifest.paquetes_pyodide);

  avisar("ifcopenshell", "IfcOpenShell e ifctester");
  const micropip = py.pyimport("micropip");
  await micropip.install(manifest.ruedas.map((r) => new URL(r, base).href), { deps: false });

  avisar("laboratorio", "validator/, reglas y modelos de ejemplo del repositorio");
  const zip = await (await fetch(new URL(`${manifest.lab.archivo}?v=${manifest.lab.sha256.slice(0, 12)}`, base))).arrayBuffer();
  py.unpackArchive(zip, "zip", { extractDir: "/lab" });
  py.runPython("import os, sys; os.chdir('/lab'); sys.path.insert(0, '/lab')");
  motor = py.pyimport("motor_web");
  return { ...JSON.parse(motor.info()), modelos: manifest.modelos };
}

/** Llama a una función de motor_web.py. Devuelve texto o, en los informes binarios, un Uint8Array. */
function llamar(funcion, peticion) {
  const r = motor[funcion](JSON.stringify(peticion));
  if (typeof r === "string") return r;
  const bytes = r.toJs();
  r.destroy();
  return bytes;
}

/** Escribe los archivos en una carpeta temporal en memoria y la borra al terminar. */
function conArchivos(archivos, hacer) {
  const dir = `/trabajo/${++carpetas}`;
  py.FS.mkdirTree(dir);
  try {
    const rutas = archivos.map(({ nombre, datos, texto }) => {
      const ruta = `${dir}/${nombre.replace(/[\\/]/g, "_")}`;
      py.FS.writeFile(ruta, texto ?? new Uint8Array(datos));
      return ruta;
    });
    return hacer(rutas, dir);
  } finally {
    for (const n of py.FS.readdir(dir)) if (n !== "." && n !== "..") py.FS.unlink(`${dir}/${n}`);
    py.FS.rmdir(dir);
  }
}

const ACCIONES = {
  /** archivos: subidos por el usuario · muestras: rutas del repositorio · ids: { repo } o { nombre, datos | texto } · matriz: TOML de 5.2 */
  auditar({ archivos = [], muestras = [], ids, ...opciones }) {
    const propio = ids && !ids.repo;
    return conArchivos(propio ? [...archivos, ids] : archivos, (rutas, carpeta) => {
      const rutaIds = propio ? rutas.pop() : ids && `/lab/${ids.repo}`;
      const todas = [...muestras.map((m) => `/lab/${m}`), ...rutas];
      return JSON.parse(llamar("auditar", { ...opciones, rutas: todas, ids: rutaIds, carpeta }));
    });
  },
  informe: (peticion) => llamar("informe", peticion),
  generar_ids: ({ toml }) => JSON.parse(llamar("generar_ids", { toml })),
  verificar_nombre: ({ nombre, naming }) => JSON.parse(llamar("verificar_nombre", { nombre, naming })),
  importar_mef: ({ formato, archivo }) =>
    conArchivos([archivo], ([ruta]) => JSON.parse(llamar("importar_mef", { formato, ruta }))),
  corregir: ({ archivo, correcciones, codigo }) =>
    conArchivos([archivo], ([ruta], dir) => {
      const destino = `${dir}/corregido.ifc`;
      llamar("corregir", { ruta, destino, correcciones, codigo });
      return py.FS.readFile(destino);
    }),
  leer: ({ ruta }) => py.FS.readFile(`/lab/${ruta}`),
};

/** De un error de Python solo interesa el mensaje, no la traza. La última línea sin sangría es "paquete.Clase: mensaje". */
function mensajeDe(err) {
  const texto = String(err?.message || err);
  if (!texto.startsWith("Traceback")) return texto;
  const lineas = texto.trimEnd().split("\n");
  let i = lineas.length - 1;
  while (i > 0 && !/^[A-Za-z_][\w.]*(:|$)/.test(lineas[i])) i--;
  return [lineas[i].replace(/^[\w.]+:\s?/, ""), ...lineas.slice(i + 1)].join("\n").trim();
}

self.onmessage = async ({ data: { tipo, id, ...peticion } }) => {
  try {
    if (tipo === "iniciar") return self.postMessage({ tipo: "listo", info: await iniciar() });
    const resultado = ACCIONES[tipo](peticion);
    self.postMessage({ tipo: "resultado", id, resultado }, resultado instanceof Uint8Array ? [resultado.buffer] : []);
  } catch (err) {
    self.postMessage({ tipo: "error", id, mensaje: mensajeDe(err) });
  }
};
