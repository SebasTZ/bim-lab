// Prepara el "motor" que corre en el navegador del usuario:
//   1. Descarga las ruedas fijadas en motor.lock.json y verifica su sha256.
//   2. Empaqueta en public/motor/lab.zip el mismo código de la CLI (validator/, lab.toml, proyectos/,
//      requisitos/, ids/, samples/) más el núcleo de ifctester y el puente motor_web.py.
//   3. Descarga los modelos reales marcados con `web = true` en referencias/modelos-externos.toml.
//   4. Escribe public/motor/manifest.json, que el worker lee al arrancar.
//
// Así la web y la terminal auditan con exactamente el mismo código Python.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync, zipSync } from "fflate";
import { parse } from "smol-toml";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(WEB, "..");
const CACHE = join(WEB, ".cache-motor");
const OUT = join(WEB, "public", "motor");
const RUEDAS = join(OUT, "ruedas");

const lock = JSON.parse(readFileSync(join(WEB, "motor.lock.json"), "utf8"));
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

async function descargar(url, esperado) {
  mkdirSync(CACHE, { recursive: true });
  const destino = join(CACHE, basename(new URL(url).pathname));
  if (existsSync(destino) && sha256(readFileSync(destino)) === esperado) return readFileSync(destino);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo descargar ${url}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const real = sha256(buf);
  if (real !== esperado) throw new Error(`sha256 no coincide para ${url}\n  esperado ${esperado}\n  obtenido ${real}`);
  writeFileSync(destino, buf);
  return buf;
}

function archivos(dir, filtro) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return nombre === "__pycache__" ? [] : archivos(ruta, filtro);
    return filtro(nombre) ? [ruta] : [];
  });
}

// 1. Ruedas
mkdirSync(RUEDAS, { recursive: true });
for (const r of lock.ruedas) {
  const buf = await descargar(r.url, r.sha256);
  writeFileSync(join(RUEDAS, r.archivo), buf);
  console.log(`  rueda  ${r.archivo} (${(buf.length / 1e6).toFixed(1)} MB)`);
}

// 2. lab.zip
const zip = {};
const agregar = (rutaRepo) => {
  zip[relative(REPO, rutaRepo).split("\\").join("/")] = new Uint8Array(readFileSync(rutaRepo));
};
archivos(join(REPO, "validator"), (n) => n.endsWith(".py")).forEach(agregar);
archivos(join(REPO, "ids"), (n) => n.endsWith(".ids")).forEach(agregar);
archivos(join(REPO, "samples"), (n) => n.toLowerCase().endsWith(".ifc")).forEach(agregar);
archivos(join(REPO, "requisitos"), (n) => n.endsWith(".toml")).forEach(agregar);
archivos(join(REPO, "proyectos"), (n) => n.endsWith(".toml")).forEach(agregar);
agregar(join(REPO, "lab.toml"));
zip["motor_web.py"] = new Uint8Array(readFileSync(join(WEB, "motor", "motor_web.py")));

const ifctester = unzipSync(new Uint8Array(await descargar(lock.ifctester.url, lock.ifctester.sha256)));
for (const [nombre, datos] of Object.entries(ifctester)) {
  if (/^ifctester\/(__init__|ids|facet|reporter)\.py$|^ifctester\/ids\.xsd$/.test(nombre)) zip[nombre] = datos;
}

const labZip = zipSync(zip, { level: 9, mtime: new Date("2026-01-01T00:00:00Z") });
writeFileSync(join(OUT, "lab.zip"), labZip);
console.log(`  lab.zip ${Object.keys(zip).length} archivos (${(labZip.length / 1e3).toFixed(0)} KB)`);

// 3. Modelos reales para los casos guiados. Van aparte de lab.zip: solo se bajan si el usuario abre el caso
const registro = parse(readFileSync(join(REPO, "referencias", "modelos-externos.toml"), "utf8"));
const modelos = registro.modelo.filter((m) => m.web);
mkdirSync(join(OUT, "modelos"), { recursive: true });
for (const m of modelos) {
  writeFileSync(join(OUT, "modelos", m.archivo), await descargar(m.url, m.sha256));
  console.log(`  modelo ${m.archivo} (${(m.bytes / 1e6).toFixed(1)} MB) · ${m.licencia}`);
}

// 4. Manifiesto
const manifest = {
  pyodide: lock.pyodide,
  paquetes_pyodide: lock.paquetes_pyodide,
  ruedas: lock.ruedas.map((r) => `ruedas/${r.archivo}`),
  lab: { archivo: "lab.zip", sha256: sha256(labZip) },
  modelos: modelos.map((m) => ({ archivo: `modelos/${m.archivo}`, software: m.software, licencia: m.licencia, atribucion: m.atribucion, pagina: m.pagina })),
  generado: new Date().toISOString(),
};
writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log("Motor listo en public/motor/");
