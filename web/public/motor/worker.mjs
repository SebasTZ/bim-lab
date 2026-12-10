// Worker del motor compartido: carga Pyodide + IfcOpenShell en un hilo aparte.
// Todo ocurre en el navegador del usuario; los modelos y matrices nunca salen de su equipo.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.mjs";

let py = null;
let motor = null;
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

  avisar("laboratorio", "validator/, lab.toml e IDS del repositorio");
  const zip = await (await fetch(new URL(`${manifest.lab.archivo}?v=${manifest.lab.sha256.slice(0, 12)}`, base))).arrayBuffer();
  py.unpackArchive(zip, "zip", { extractDir: "/lab" });
  py.runPython("import os, sys; os.chdir('/lab'); sys.path.insert(0, '/lab')");
  motor = py.pyimport("motor_web");
  return JSON.parse(motor.info());
}

function escribir(dir, archivo) {
  py.FS.mkdirTree(dir);
  const ruta = `${dir}/${archivo.nombre.replace(/[\\/]/g, "_")}`;
  py.FS.writeFile(ruta, new Uint8Array(archivo.datos));
  return ruta;
}

async function auditar({ archivos, muestras, ids }) {
  const dir = `/trabajo/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const rutas = [...(muestras || []).map((m) => `/lab/${m}`), ...(archivos || []).map((a) => escribir(dir, a))];
  let idsRuta = null;
  if (ids?.datos) idsRuta = escribir(dir, ids);
  else if (ids?.texto) {
    py.FS.mkdirTree(dir);
    idsRuta = `${dir}/${(ids.nombre || "personalizado.ids").replace(/[\\/]/g, "_")}`;
    py.FS.writeFile(idsRuta, ids.texto);
  } else if (ids?.repo) idsRuta = `/lab/${ids.repo}`;
  const lista = py.toPy(rutas);
  try {
    return JSON.parse(motor.auditar(lista, idsRuta));
  } finally {
    lista.destroy();
    // Liberar la memoria del navegador: los archivos subidos no se guardan
    if (py.FS.analyzePath(dir).exists) {
      for (const n of py.FS.readdir(dir)) if (n !== "." && n !== "..") py.FS.unlink(`${dir}/${n}`);
      py.FS.rmdir(dir);
    }
  }
}

async function generarIds({ toml }) {
  return JSON.parse(motor.generar_ids(toml));
}

async function verificarNombre({ nombre, naming }) {
  return JSON.parse(motor.verificar_nombre(nombre, naming ? JSON.stringify(naming) : null));
}

self.onmessage = async ({ data }) => {
  try {
    if (data.tipo === "iniciar") self.postMessage({ tipo: "listo", info: await iniciar() });
    else if (data.tipo === "auditar") self.postMessage({ tipo: "resultado", id: data.id, resultado: await auditar(data) });
    else if (data.tipo === "generar_ids") self.postMessage({ tipo: "resultado", id: data.id, resultado: await generarIds(data) });
    else if (data.tipo === "verificar_nombre")
      self.postMessage({ tipo: "resultado", id: data.id, resultado: await verificarNombre(data) });
  } catch (err) {
    self.postMessage({ tipo: "error", id: data.id, mensaje: String(err?.message || err) });
  }
};
