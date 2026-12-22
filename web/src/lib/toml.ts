// Escribe matrices y MIDP con el mismo estilo que los .toml del repositorio.

type Fila = Record<string, unknown>;

const esFila = (v: unknown): v is Fila => typeof v === "object" && v !== null && !Array.isArray(v);
const esLista = (v: unknown): v is Fila[] => Array.isArray(v) && v.length > 0 && v.every(esFila);

function valor(v: unknown): string {
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map(valor).join(", ")}]`;
  const texto = String(v ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\s*\r?\n\s*/g, " ").trim();
  return `"${texto}"`;
}

function bloque(titulo: string, fila: Fila, sangria = ""): string[] {
  const pares = Object.entries(fila).filter(([, v]) => v !== undefined && v !== "" && !esLista(v) && !(Array.isArray(v) && !v.length));
  const ancho = Math.max(0, ...pares.map(([k]) => k.length));
  return [`${sangria}${titulo}`, ...pares.map(([k, v]) => `${sangria}${(/^[\w-]+$/.test(k) ? k : `"${k}"`).padEnd(ancho)} = ${valor(v)}`), ""];
}

export function aToml(datos: Fila, cabecera = ""): string {
  const lineas = cabecera ? [...cabecera.split("\n").map((l) => `# ${l}`.trimEnd()), ""] : [];
  for (const [nombre, contenido] of Object.entries(datos)) {
    if (esLista(contenido)) {
      for (const fila of contenido) {
        lineas.push(...bloque(`[[${nombre}]]`, fila));
        for (const [sub, filas] of Object.entries(fila)) {
          if (esLista(filas)) for (const f of filas) lineas.push(...bloque(`[[${nombre}.${sub}]]`, f, "  "));
        }
      }
    } else if (esFila(contenido)) lineas.push(...bloque(`[${nombre}]`, contenido));
  }
  return `${lineas.join("\n").trimEnd()}\n`;
}
