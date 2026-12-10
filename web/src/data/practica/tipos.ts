import type { ClaseContenido } from "../actividades";

interface BaseEjercicio {
  id: string;
  titulo: string;
  enunciado: string;
  clase: ClaseContenido;
  explicacion: string;
  fuente?: string;
}

export interface EjercicioElegir extends BaseEjercicio {
  tipo: "elegir";
  opciones: { id: string; texto: string }[];
  correcta: string;
}

export interface EjercicioOrdenar extends BaseEjercicio {
  tipo: "ordenar";
  /** Orden inicial (desordenado) que ve el usuario */
  itemsIniciales: { id: string; texto: string }[];
  /** Secuencia correcta de ids */
  ordenCorrecto: string[];
}

export interface EjercicioCompletar extends BaseEjercicio {
  tipo: "completar";
  /** Segmentos de texto o huecos interactivos */
  partes: Array<
    | { texto: string }
    | { hueco: string; opciones: string[]; correcta: string; etiqueta: string }
  >;
}

export interface EjercicioDetectar extends BaseEjercicio {
  tipo: "detectar";
  contexto: string;
  /** Fragmentos clickeables; exactamente uno o varios son el error */
  fragmentos: { id: string; etiqueta: string; texto: string; esError: boolean }[];
}

export type Ejercicio =
  | EjercicioElegir
  | EjercicioOrdenar
  | EjercicioCompletar
  | EjercicioDetectar;
