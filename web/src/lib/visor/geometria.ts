// Pide la geometría al worker y la guarda por SHA-256: el visor y las capturas del BCF usan la misma.
import type { Geometria } from "./tipos";

const MAX_EN_MEMORIA = 4;
const guardadas = new Map<string, Promise<Geometria>>();
const pendientes = new Map<number, { resolve: (g: Geometria) => void; reject: (e: Error) => void }>();
let worker: Worker | null = null;
let siguienteId = 1;

function obtenerWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL("./geometria.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = ({ data }) => {
    const p = pendientes.get(data.id);
    pendientes.delete(data.id);
    data.error ? p?.reject(new Error(data.error)) : p?.resolve(data.geometria);
  };
  worker.onerror = (e) => {
    for (const p of pendientes.values()) p.reject(new Error(e.message || "El lector de geometría no pudo iniciar"));
    pendientes.clear();
    worker = null;
  };
  return worker;
}

export function cargarGeometria(sha256: string, datos: Uint8Array): Promise<Geometria> {
  const previa = guardadas.get(sha256);
  if (previa) return previa;
  const pedida = new Promise<Geometria>((resolve, reject) => {
    const id = siguienteId++;
    pendientes.set(id, { resolve, reject });
    obtenerWorker().postMessage({ id, datos });
  });
  pedida.catch(() => guardadas.delete(sha256));
  guardadas.set(sha256, pedida);
  if (guardadas.size > MAX_EN_MEMORIA) guardadas.delete(guardadas.keys().next().value!);
  return pedida;
}
