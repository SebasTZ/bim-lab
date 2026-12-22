// Los .toml del repositorio se convierten a datos al construir (ver astro.config.mjs).
declare module "*.toml" {
  const datos: any;
  export default datos;
}
