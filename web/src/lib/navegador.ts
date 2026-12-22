// Descargas y memoria local. El navegador puede bloquear o llenar localStorage: nunca debe romper un laboratorio.
import type { Lote } from "./tipos";

export function descargar(nombre: string, contenido: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  Object.assign(document.createElement("a"), { href: url, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function leer<T>(clave: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? "null");
  } catch {
    return null;
  }
}

export function guardar(clave: string, valor: unknown): boolean {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

/** Lo que comparten los laboratorios entre sí. Cambia la versión cuando cambia la forma de los datos. */
export const CLAVES = {
  pir: "bim-lab:pir:5-1:v2",
  eir: "bim-lab:eir-ids:5-2:v2",
  prebep: "bim-lab:prebep:5-3:v2",
  midp: "bim-lab:midp:5-4:v2",
  movilizacion: "bim-lab:movilizacion:5-5:v2",
  auditoria: "bim-lab:auditoria:5-6:v2",
  cde: "bim-lab:cde:5-6:v2",
  aceptacion: "bim-lab:aceptacion:5-7:v2",
  cierre: "bim-lab:cierre:5-8:v2",
} as const;

/** Versión ligera del reporte para guardarla: un modelo grande puede traer miles de observaciones. */
export function resumir(lote: Lote): Lote {
  return { ...lote, comparison: undefined, reports: lote.reports.map((r) => ({ ...r, checks: r.checks.map((c) => ({ ...c, issues: [] })) })) };
}
