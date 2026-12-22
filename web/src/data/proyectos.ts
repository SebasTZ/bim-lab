// Fuente única: los mismos .toml que lee la CLI. La web no guarda copias de reglas, matrices ni entregables.
import reglasLab from "../../../lab.toml";
import reglasCstm from "../../../proyectos/CSTM.toml";
import midpCstm from "../../../requisitos/CSTM-midp.toml";
import matrizCstm from "../../../requisitos/CSTM-requisitos.toml";
import matrizLab from "../../../requisitos/LAB01-requisitos.toml";
import type { ClaseContenido } from "./actividades";

export type Capa = "ids" | "coherencia" | "manual";

export interface Necesidad {
  id: string;
  pregunta: string;
  decision: string;
  hito?: string;
  upss?: string;
  clase?: ClaseContenido;
  fuente?: string;
}

export interface Exigencia {
  tipo: "atributo" | "propiedad" | "pertenece_a";
  nombre?: string;
  pset?: string;
  tipo_dato?: string;
  entidad?: string;
  relacion?: string;
  valor?: string;
  valores?: string[];
  patron?: string;
  minimo?: number;
  maximo?: number;
}

export interface Requisito {
  id: string;
  nombre: string;
  responde_a: string;
  clase: ClaseContenido;
  fuente: string;
  capa?: Capa;
  aplica_a?: string | string[];
  min_ocurrencias?: number;
  descripcion?: string;
  instrucciones?: string;
  exige?: Exigencia[];
  control?: "valor_unico" | "medida_minima" | "programa";
  atributo?: string;
  minimo?: number;
  area?: string;
  ambiente?: { nombre: string; cantidad?: number; area_min?: number }[];
}

export interface Matriz {
  meta: Record<string, string | string[]> & { proyecto: string; titulo: string; clase: ClaseContenido; ifc_version: string[] };
  necesidad: Necesidad[];
  requisito: Requisito[];
}

export interface EntregableMidp {
  contenedor: string;
  titulo: string;
  disciplina: string;
  formato: string;
  edt?: string;
  componente?: string;
  responsable?: string;
  hito?: string;
  hitos?: string[];
  dias?: number;
  loin?: string;
  [otro: string]: unknown;
}

export interface Midp {
  meta: Record<string, string>;
  componentes?: Record<string, string>;
  entregable: EntregableMidp[];
}

export interface Convencion {
  separator: string;
  fields: string[];
  rules: Record<string, string>;
}

export type CodigoProyecto = "CSTM" | "LAB01";

export const MATRICES: Record<CodigoProyecto, Matriz> = { CSTM: matrizCstm, LAB01: matrizLab };
export const CONVENCIONES: Record<CodigoProyecto, Convencion> = { CSTM: reglasCstm.naming, LAB01: reglasLab.naming };
/** Archivo de reglas que recibe el motor en cada caso. */
export const CONFIG: Record<CodigoProyecto, string> = { CSTM: "proyectos/CSTM.toml", LAB01: "lab.toml" };
export const MIDP_CSTM: Midp = midpCstm;

export const capaDe = (r: Requisito): Capa => r.capa ?? "ids";
export const CAPA_INFO: Record<Capa, { etiqueta: string; quien: string }> = {
  ids: { etiqueta: "IDS", quien: "Regla del .ids: revisa cada elemento por separado" },
  coherencia: { etiqueta: "Coherencia", quien: "Regla en Python: revisa el modelo completo" },
  manual: { etiqueta: "Manual", quien: "La revisa una persona; el informe la deja pendiente" },
};

export const DISCIPLINAS: Record<string, string> = {
  A: "Arquitectura",
  S: "Estructuras",
  P: "Instalaciones sanitarias",
  E: "Instalaciones eléctricas",
  M: "Instalaciones mecánicas",
  Y: "Equipamiento y mobiliario",
  G: "Geotecnia y topografía",
  Q: "Costos y metrados",
  Z: "Gestión, federado o general",
};
