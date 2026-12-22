// Forma del reporte que produce validator/audit.py (`armar_reporte`, formato 2).

export interface Observacion {
  message: string;
  requirement: string;
  guid: string | null;
  ifc_class: string | null;
  name: string | null;
  storey: string | null;
}

export interface Regla {
  code: string;
  name: string;
  passed: boolean;
  source: "contenedor" | "ids" | "coherencia";
  applicable: number;
  failed: number;
  issues: Observacion[];
  trace: string | null;
  basis: string | null;
  fix: string | null;
  details: string[];
  not_applicable: boolean;
}

export interface Reporte {
  file: string;
  sha256: string;
  schema: string | null;
  project_guid: string | null;
  project_name: string | null;
  authoring: string | null;
  elements: number;
  verdict: "PASS" | "FAIL";
  checks: Regla[];
}

export interface Entregable {
  contenedor: string;
  titulo?: string;
  formato?: string;
  responsable?: string;
  hito?: string;
}

export interface Entrega {
  hito: string;
  programados: number;
  recibidos: Entregable[];
  faltantes: Entregable[];
  fuera_del_hito: string[];
  revision_manual: Entregable[];
}

export type ObservacionLote = Observacion & { file: string; code: string; rule: string; source: string };

export interface Comparacion {
  previo_generado: string;
  previo_ids: string;
  mismo_ids: boolean;
  cerradas: ObservacionLote[];
  persistentes: ObservacionLote[];
  nuevas: ObservacionLote[];
  por_archivo: {
    file: string;
    file_previo: string | null;
    previo: string;
    actual: string;
    cambio: string;
    cerradas: number;
    persistentes: number;
    nuevas: number;
  }[];
}

export interface Lote {
  format: number;
  generated_at: string;
  project: string;
  ids: string;
  manual_review: { code: string; name: string; criterion: string; trace: string }[];
  reports: Reporte[];
  delivery?: Entrega;
  comparison?: Comparacion;
}
