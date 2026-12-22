// Recorre el laboratorio en un Chrome real y comprueba que da los mismos veredictos que la CLI.
//
//   pnpm build && pnpm prueba             contra web/dist
//   pnpm prueba https://bim.sebastz.com   contra el sitio publicado
//
// Usa el Chrome instalado. Si está en otra ruta: CHROME=/ruta/al/chrome pnpm prueba
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { unzipSync } from "fflate";
import { chromium } from "playwright-core";

const WEB = join(import.meta.dirname, "..");
const ESPERADO = JSON.parse(readFileSync(join(WEB, "..", "tests", "esperado.json"), "utf8"));
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm" };
const ESPERA = 120_000; // La primera carga baja Pyodide e IfcOpenShell

function servir(raiz) {
  const servidor = createServer((req, res) => {
    let ruta = join(raiz, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (existsSync(ruta) && statSync(ruta).isDirectory()) ruta = join(ruta, "index.html");
    if (!existsSync(ruta)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TIPOS[extname(ruta)] ?? "application/octet-stream" }).end(readFileSync(ruta));
  });
  return new Promise((listo) => servidor.listen(0, "127.0.0.1", () => listo(servidor)));
}

const servidor = process.argv[2] ? null : await servir(join(WEB, "dist"));
const base = process.argv[2] ?? `http://127.0.0.1:${servidor.address().port}`;
const navegador = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }),
  // WebGL por software: los servidores de integración continua no tienen tarjeta gráfica
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

try {
  const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const errores = [];
  pagina.on("pageerror", (e) => errores.push(e.message));
  pagina.on("console", (m) => m.type() === "error" && errores.push(m.text()));
  const boton = (nombre, dentro = pagina, exact = false) => dentro.getByRole("button", { name: nombre, exact });
  const bajar = async (nombre, dentro) => {
    const [descarga] = await Promise.all([pagina.waitForEvent("download"), boton(nombre, dentro, true).click()]);
    return readFileSync(await descarga.path());
  };
  const visorListo = () => pagina.waitForFunction(() => document.querySelector(".visor") && !document.querySelector(".visor .aviso"), null, { timeout: ESPERA });

  // Con una conexión lenta el código llega después que la página: el primer clic no se debe perder
  await pagina.route("**/_astro/*.js", async (ruta) => {
    await new Promise((seguir) => setTimeout(seguir, 400));
    await ruta.continue();
  });
  await pagina.goto(`${base}/actividad/5-6/laboratorio/`);
  await boton("Encender el laboratorio").click();
  await pagina.getByLabel("Reglas del proyecto").waitFor({ timeout: ESPERA });
  console.log("✓ El motor enciende con el primer clic");

  for (const [config, modelos] of Object.entries(ESPERADO)) {
    if (!config.endsWith(".toml")) continue;
    await pagina.getByLabel("Reglas del proyecto").selectOption(config);
    await boton("Probar con los modelos de ejemplo").click();
    await pagina.getByRole("heading", { name: Object.keys(modelos)[0] }).waitFor({ timeout: ESPERA });
    const lote = JSON.parse(await bajar("JSON"));
    const obtenido = Object.fromEntries(lote.reports.map((r) => [r.file, r.checks.filter((c) => !c.passed).map((c) => c.code).sort()]));
    assert.deepEqual(obtenido, modelos, `La web no coincide con la CLI en ${config}`);
    console.log(`✓ ${config}: mismos veredictos que la CLI`);
  }

  await boton("Ver PUE-005 en 3D").click();
  await visorListo();
  assert.match(await pagina.locator(".visor .ficha").innerText(), /PUE-005[\s\S]*R11/);
  console.log("✓ El visor abre el elemento observado");

  await boton("Caso guiado").click();
  await boton("Descargar y auditar").click();
  const r03 = pagina.locator(".caso .reporte li", { has: pagina.locator(".regla", { hasText: "R03" }) });
  await r03.getByRole("button", { name: "Mostrar las 57 observaciones" }).click({ timeout: ESPERA });
  assert.equal(await r03.locator(".observaciones li").count(), 57);
  await r03.locator(".regla").click();
  assert.equal(await r03.locator(".observaciones").count(), 0);
  console.log("✓ Cada regla muestra todas sus observaciones y se pliega");

  await pagina.getByLabel("El atajo").check();
  await boton("Corregir y volver a auditar").click();
  await pagina.getByText("Todavía se rechaza por R07").waitFor({ timeout: ESPERA });
  const bcf = Object.keys(unzipSync(new Uint8Array(await bajar("BCF", pagina.locator(".resultado")))));
  assert.deepEqual(bcf.map((n) => n.split("/").pop()).sort(), ["bcf.version", "markup.bcf", "snapshot.png", "viewpoint.bcfv"]);
  console.log("✓ El atajo pasa el IDS y lo detecta la capa 3; el BCF lleva su vista 3D");

  await pagina.getByLabel("Numerarlos por nivel").check();
  await boton("Corregir y volver a auditar").click();
  await pagina.getByText("Aprobado: ya puedes promoverlo").waitFor({ timeout: ESPERA });
  assert.equal(await pagina.locator(".caso .cerradas dd").innerText(), "59");
  console.log("✓ El dúplex corregido se aprueba y cierra las 59 observaciones");

  assert.deepEqual(errores, [], "La consola del navegador tiene errores");
} finally {
  await navegador.close();
  servidor?.close();
}
