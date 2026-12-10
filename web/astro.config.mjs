import { defineConfig } from "astro/config";
import vue from "@astrojs/vue";
import mdx from "@astrojs/mdx";

// Sitio 100 % estático: el validador corre en el navegador de cada usuario (Pyodide),
// así que Vercel solo sirve archivos. No hay funciones ni servidor.
export default defineConfig({
  integrations: [vue(), mdx()],
});
