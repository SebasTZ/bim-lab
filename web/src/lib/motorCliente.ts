// Cliente ligero compartido para el Web Worker del motor Pyodide (/motor/worker.mjs).
// El worker solo se instancia cuando el usuario entra a un laboratorio que lo necesita y pulsa encender.
import { ref } from "vue";

export const PASOS_MOTOR = [
  { id: "python", texto: "Python en el navegador" },
  { id: "paquetes", texto: "Librerías científicas" },
  { id: "ifcopenshell", texto: "IfcOpenShell e ifctester" },
  { id: "laboratorio", texto: "Reglas del laboratorio" },
];

export function usarMotor() {
  const estado = ref<"apagado" | "cargando" | "listo" | "error">("apagado");
  const pasoActual = ref<string | null>(null);
  const info = ref<any>(null);
  const errorMotor = ref("");
  const segundos = ref(0);

  let worker: Worker | null = null;
  const pendientes = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  let siguienteId = 1;
  let reloj: ReturnType<typeof setInterval> | null = null;

  function encender() {
    if (estado.value === "cargando" || estado.value === "listo") return;
    estado.value = "cargando";
    errorMotor.value = "";
    segundos.value = 0;
    const inicio = performance.now();
    reloj = setInterval(() => {
      segundos.value = Math.round((performance.now() - inicio) / 1000);
    }, 500);
    worker = new Worker("/motor/worker.mjs", { type: "module" });
    worker.onmessage = ({ data }) => {
      if (data.tipo === "progreso") {
        pasoActual.value = data.paso;
      } else if (data.tipo === "listo") {
        if (reloj) clearInterval(reloj);
        info.value = data.info;
        estado.value = "listo";
      } else if (data.tipo === "resultado" || data.tipo === "error") {
        const p = pendientes.get(data.id);
        if (p) {
          pendientes.delete(data.id);
          data.tipo === "error" ? p.reject(new Error(data.mensaje)) : p.resolve(data.resultado);
        } else if (data.tipo === "error") {
          if (reloj) clearInterval(reloj);
          estado.value = "error";
          errorMotor.value = data.mensaje;
        }
      }
    };
    worker.onerror = (e) => {
      if (reloj) clearInterval(reloj);
      estado.value = "error";
      errorMotor.value = e.message || "El motor no pudo iniciar.";
    };
    worker.postMessage({ tipo: "iniciar" });
  }

  function pedir(mensaje: Record<string, any>, transferir: Transferable[] = []) {
    if (!worker || estado.value !== "listo") {
      return Promise.reject(new Error("El motor aún no está encendido."));
    }
    const id = siguienteId++;
    return new Promise<any>((resolve, reject) => {
      pendientes.set(id, { resolve, reject });
      worker!.postMessage({ ...mensaje, id }, transferir);
    });
  }

  function estadoPaso(id: string) {
    const i = PASOS_MOTOR.findIndex((p) => p.id === id);
    const actual = PASOS_MOTOR.findIndex((p) => p.id === pasoActual.value);
    if (estado.value === "listo" || i < actual) return "hecho";
    return i === actual ? "activo" : "espera";
  }

  function apagar() {
    if (reloj) clearInterval(reloj);
    worker?.terminate();
    worker = null;
  }

  return {
    estado,
    pasoActual,
    info,
    errorMotor,
    segundos,
    encender,
    pedir,
    estadoPaso,
    apagar,
  };
}
