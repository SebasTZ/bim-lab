import { defineConfig } from "astro/config";
import vue from "@astrojs/vue";
import mdx from "@astrojs/mdx";
import { parse } from "smol-toml";

// Las matrices, el MIDP y las reglas de cada proyecto se leen de los mismos .toml que usa la CLI
// (../requisitos, ../proyectos, ../lab.toml). Se convierten al construir: el navegador recibe datos, no un lector de TOML.
const toml = {
  name: "bim-lab:toml",
  transform: (codigo, id) => (id.endsWith(".toml") ? { code: `export default ${JSON.stringify(parse(codigo))}`, map: null } : undefined),
};

// Sitio 100 % estático: el validador corre en el navegador de cada usuario (Pyodide),
// así que Vercel solo sirve archivos. No hay funciones ni servidor.
export default defineConfig({
  integrations: [vue(), mdx()],
  vite: {
    plugins: [toml],
    server: { fs: { allow: [".."] } },
    worker: { format: "es" },
  },
});
