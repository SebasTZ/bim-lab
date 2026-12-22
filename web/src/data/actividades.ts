export type ClaseContenido = "NORMATIVO" | "DIDACTICO" | "PROPUESTA";

export interface Actividad {
  id: string;
  codigo: string;
  nombreIso: string;
  nombreMef: string;
  resumen: string;
  actorPrincipal: string;
  documentosClave: string[];
  estadoCde: string;
  laboratorioObjetivo: string;
  disponible: {
    teoria: boolean;
    practica: boolean;
    laboratorio: boolean;
  };
}

export const CLASE_INFO: Record<
  ClaseContenido,
  { etiqueta: string; descripcion: string; css: string }
> = {
  NORMATIVO: {
    etiqueta: "Normativo",
    descripcion: "Respaldado directamente por una fuente oficial (ISO 19650, Plan BIM Perú / MEF, buildingSMART, RNE o norma técnica del MINSA).",
    css: "clase-normativo",
  },
  DIDACTICO: {
    etiqueta: "Didáctico",
    descripcion: "Ejemplo o simplificación creada para practicar la metodología; no sustituye a un requisito contractual real.",
    css: "clase-didactico",
  },
  PROPUESTA: {
    etiqueta: "Propuesta",
    descripcion: "Borrador técnico planteado para el caso de estudio pendiente de amarrar a cláusulas específicas de la norma vigente.",
    css: "clase-propuesta",
  },
};

export const CASO_ESTUDIO = {
  nombre: "Centro de Salud nivel I-4 · Tingo María",
  fase: "Expediente técnico con metodología BIM",
  codigo: "CSTM",
  cui: "2550234 (ficticio)",
  plazoDias: 150,
  hitos: [
    { id: "H-01", nombre: "Inicio, BEP contractual y MIDP inicial", dias: "Día 1–10" },
    { id: "H-02", nombre: "Estudios básicos (topografía y suelos)", dias: "Día 11–35" },
    { id: "H-03", nombre: "Anteproyecto arquitectónico validado", dias: "Día 36–60" },
    { id: "H-04", nombre: "Ingeniería de detalle por especialidad", dias: "Día 61–100" },
    { id: "H-05", nombre: "Coordinación federada y compatibilización", dias: "Día 91–110" },
    { id: "H-06", nombre: "Metrados, presupuesto y cronograma de obra", dias: "Día 111–125" },
    { id: "H-07", nombre: "Levantamiento de observaciones", dias: "Día 126–139" },
    { id: "H-08", nombre: "Aprobación resolutiva y cierre de información", dias: "Día 140–150" },
  ],
  convencionEjemplo: "CSTM-CONS-B01-ZZ-M3-A-0001.ifc",
  convencionCampos: "Proyecto-Originador-Volumen-Nivel-Tipo-Disciplina-Número",
  nota: "Caso de estudio ficticio con fines formativos. No corresponde a una contratación real ni reproduce plantillas o datos internos de ninguna entidad pública.",
} as const;

export const ACTIVIDADES: Actividad[] = [
  {
    id: "5-1",
    codigo: "5.1",
    nombreIso: "Evaluación y necesidad",
    nombreMef: "Evaluación y necesidad",
    resumen: "La entidad define qué decisiones debe tomar, formula sus PIR, fija hitos, estándar de información y configura el CDE/EDC.",
    actorPrincipal: "Parte que designa (Entidad pública)",
    documentosClave: ["PIR", "Hitos de entrega", "Estándar de información", "Protocolo", "EDC/CDE"],
    estadoCde: "Configuración previa del CDE/EDC (sin entregables aún)",
    laboratorioObjetivo: "Editor de matriz PIR: redactar necesidades de información como preguntas trazables a hitos y decisiones.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-2",
    codigo: "5.2",
    nombreIso: "Invitación a licitar",
    nombreMef: "Licitación / Invitación a licitar",
    resumen: "La entidad traduce las PIR en Requisitos de Intercambio (EIR) y los integra a los documentos de licitación.",
    actorPrincipal: "Parte que designa (Entidad pública)",
    documentosClave: ["EIR", "Información de referencia", "Criterios de evaluación"],
    estadoCde: "Información de referencia compartida para postores",
    laboratorioObjetivo: "De PIR a EIR: decidir quién verifica cada requisito y generar un .ids válido en el navegador, desde cero o desde los formatos del MEF.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-3",
    codigo: "5.3",
    nombreIso: "Respuesta a la licitación",
    nombreMef: "Respuesta a la licitación",
    resumen: "El postor propone cómo cumplirá el EIR mediante el Plan de Ejecución BIM previo a la designación (Pre-BEP) y su evaluación de capacidades.",
    actorPrincipal: "Parte designada principal (Postor / Consultor)",
    documentosClave: ["Pre-BEP (BEP de oferta)", "Evaluación de capacidades (CCA)", "Plan de movilización"],
    estadoCde: "Propuesta técnica (aún fuera del flujo de producción del proyecto)",
    laboratorioObjetivo: "Constructor de Pre-BEP: declarar cómo el proveedor responderá a cada requisito del EIR.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-4",
    codigo: "5.4",
    nombreIso: "Nombramiento",
    nombreMef: "Designación / Contratación",
    resumen: "Se confirma el BEP contractual, se cierra la matriz de responsabilidades y se programan entregables en TIDP y MIDP.",
    actorPrincipal: "Entidad y Parte designada principal",
    documentosClave: ["BEP contractual", "Matriz de responsabilidades", "TIDP", "MIDP"],
    estadoCde: "Línea base documental aprobada antes de producir modelos",
    laboratorioObjetivo: "BEP confirmado y programación MIDP/TIDP desde la EDT o importada de los formatos oficiales del MEF.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-5",
    codigo: "5.5",
    nombreIso: "Movilización",
    nombreMef: "Movilización",
    resumen: "El equipo prueba recursos, software, interoperabilidad IFC, convención de nombres y acceso al CDE antes de modelar a escala.",
    actorPrincipal: "Parte designada principal y equipos de tarea",
    documentosClave: ["Prueba de interoperabilidad", "Validación del EDC", "Capacitación"],
    estadoCde: "Entorno de pruebas del CDE/EDC verificado",
    laboratorioObjetivo: "Probar la convención de nombres y el IDS con un archivo de prueba antes del primer entregable.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-6",
    codigo: "5.6",
    nombreIso: "Producción colaborativa de información",
    nombreMef: "Producción colaborativa de la información",
    resumen: "Los especialistas producen contenedores en Trabajo en Progreso, ejecutan control de calidad y promueven a Compartido.",
    actorPrincipal: "Equipos de tarea y Coordinador / Gestor BIM",
    documentosClave: ["Modelos IFC", "Reportes QA / IDS", "Incidencias BCF"],
    estadoCde: "Trabajo en progreso (WIP) → Compartido",
    laboratorioObjetivo: "Validador de entregables en tres capas, con visor 3D, BCF y un caso guiado con un modelo de Revit, más un simulador de estados del CDE.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-7",
    codigo: "5.7",
    nombreIso: "Entrega del modelo de información",
    nombreMef: "Entrega del modelo de información",
    resumen: "La entidad revisa y autoriza el modelo de información frente al EIR; solo el entregable conforme pasa a Publicado.",
    actorPrincipal: "Parte que designa (Entidad / Supervisor)",
    documentosClave: ["Acta de revisión / conformidad", "Modelo autorizado"],
    estadoCde: "Compartido → Publicado (o devuelto con observaciones)",
    laboratorioObjetivo: "Compuerta de la entidad: comprobar que llegó todo lo del hito, aceptar solo lo conforme y emitir el acta para firmar.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
  {
    id: "5-8",
    codigo: "5.8",
    nombreIso: "Cierre del proyecto",
    nombreMef: "Cierre del proyecto",
    resumen: "Se archiva el Modelo de Información del Proyecto (PIM), se prepara la transferencia al activo (AIM) y se documentan lecciones aprendidas.",
    actorPrincipal: "Parte que designa y Parte designada principal",
    documentosClave: ["PIM archivado", "Lecciones aprendidas", "Tablero de KPIs"],
    estadoCde: "Publicado → Archivado",
    laboratorioObjetivo: "Archivo del modelo, registro de lecciones aprendidas y tablero de KPIs de calidad de información.",
    disponible: { teoria: true, practica: true, laboratorio: true },
  },
];

export function obtenerActividad(id: string): Actividad | undefined {
  return ACTIVIDADES.find((a) => a.id === id);
}

export function rutaInicialActividad(a: Actividad): string | null {
  if (a.disponible.teoria) return `/actividad/${a.id}/teoria`;
  if (a.disponible.practica) return `/actividad/${a.id}/practica`;
  if (a.disponible.laboratorio) return `/actividad/${a.id}/laboratorio`;
  return null;
}
