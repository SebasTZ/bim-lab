// Cliente del Web Worker del motor (/motor/worker.mjs).
// Hay un solo motor por página: los laboratorios que conviven en ella comparten el mismo worker.
// No arranca solo: el usuario lo enciende, porque la primera vez descarga unos 30 MB.
import { ref } from "vue";
import type { Lote } from "./tipos";

export const PASOS_MOTOR = [
  { id: "python", texto: "Python en el navegador" },
  { id: "paquetes", texto: "Librerías científicas" },
  { id: "ifcopenshell", texto: "IfcOpenShell e ifctester" },
  { id: "laboratorio", texto: "Reglas del laboratorio" },
];

export interface ProyectoMotor {
  config: string;
  codigo: string;
  nombre: string;
  ids: string;
  naming: { separator: string; fields: string[]; rules: Record<string, string> };
  muestras: string[];
  hitos: string[];
}

export interface InfoMotor {
  ifcopenshell: string;
  ifctester: string;
  ids: string[];
  proyectos: ProyectoMotor[];
  modelos: { archivo: string; software: string; licencia: string; atribucion: string; pagina: string }[];
}

export interface ArchivoEntrada {
  nombre: string;
  datos: ArrayBuffer | Uint8Array;
}

export interface PeticionAuditoria {
  archivos?: ArchivoEntrada[];
  muestras?: string[];
  ids?: { repo: string } | { nombre: string; texto: string } | ArchivoEntrada;
  matriz?: string; // TOML de 5.2: reemplaza a `config` y a `ids`
  config?: string;
  revisar_nombre?: boolean;
  hito?: string;
  previo?: Lote;
}

const estado = ref<"apagado" | "cargando" | "listo" | "error">("apagado");
const pasoActual = ref<string | null>(null);
const info = ref<InfoMotor | null>(null);
const errorMotor = ref("");
const segundos = ref(0);

let worker: Worker | null = null;
let siguienteId = 1;
let reloj: ReturnType<typeof setInterval> | undefined;
const pendientes = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();

function fallar(mensaje: string) {
  clearInterval(reloj);
  worker?.terminate();
  worker = null;
  estado.value = "error";
  errorMotor.value = mensaje;
  for (const p of pendientes.values()) p.reject(new Error(mensaje));
  pendientes.clear();
}

function encender() {
  if (estado.value === "cargando" || estado.value === "listo") return;
  estado.value = "cargando";
  errorMotor.value = "";
  segundos.value = 0;
  const inicio = performance.now();
  reloj = setInterval(() => (segundos.value = Math.round((performance.now() - inicio) / 1000)), 500);

  worker = new Worker("/motor/worker.mjs", { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.tipo === "progreso") pasoActual.value = data.paso;
    else if (data.tipo === "listo") {
      clearInterval(reloj);
      info.value = data.info;
      estado.value = "listo";
    } else {
      const p = pendientes.get(data.id);
      pendientes.delete(data.id);
      if (!p) fallar(data.mensaje); // Falló el arranque: ese mensaje no lleva id
      else if (data.tipo === "error") p.reject(new Error(data.mensaje));
      else p.resolve(data.resultado);
    }
  };
  worker.onerror = (e) => fallar(e.message || "El motor no pudo iniciar. Revisa tu conexión y vuelve a intentar.");
  worker.postMessage({ tipo: "iniciar" });
}

function pedir<T>(tipo: string, peticion: object): Promise<T> {
  if (!worker || estado.value !== "listo") return Promise.reject(new Error("El motor aún no está encendido."));
  const id = siguienteId++;
  return new Promise<T>((resolve, reject) => {
    pendientes.set(id, { resolve, reject });
    // Se clona al enviar: los datos del modelo se vuelven a usar en el visor 3D.
    // JSON quita los proxies reactivos de Vue, que postMessage no puede clonar.
    worker!.postMessage({ tipo, id, ...peticion });
  });
}

/** Copia sin proxies de Vue. Los binarios no pasan por aquí. */
export const plano = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

const auditar = ({ archivos, ids, previo, muestras, ...resto }: PeticionAuditoria) =>
  pedir<Lote>("auditar", {
    ...resto,
    archivos: archivos?.map(({ nombre, datos }) => ({ nombre, datos })),
    muestras: muestras && [...muestras],
    ids: ids && { ...ids },
    previo: plano(previo),
  });

export function usarMotor() {
  const estadoPaso = (id: string) => {
    const i = PASOS_MOTOR.findIndex((p) => p.id === id);
    const actual = PASOS_MOTOR.findIndex((p) => p.id === pasoActual.value);
    if (estado.value === "listo" || i < actual) return "hecho";
    return i === actual ? "activo" : "espera";
  };
  return { estado, info, errorMotor, segundos, encender, estadoPaso, pedir, auditar };
}
