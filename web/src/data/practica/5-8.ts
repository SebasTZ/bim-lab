import type { Ejercicio } from "./tipos";

export const PRACTICA_5_8: Ejercicio[] = [
  {
    id: "p58-e1",
    tipo: "elegir",
    titulo: "Diferencia entre PIM y AIM al cerrar el proyecto",
    enunciado:
      "Al cerrar el expediente técnico (y luego la obra) del Centro de Salud I-4 Tingo María, ¿qué relación existe entre el PIM y el AIM según ISO 19650?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "El PIM (Modelo de Información del Proyecto) se archiva al cerrar la entrega y los datos útiles para operar el establecimiento alimentan al AIM (Modelo de Información del Activo)." },
      { id: "b", texto: "El PIM se borra por completo una vez impresos los planos en papel." },
      { id: "c", texto: "El AIM solo se usa durante la licitación (5.2) y no sirve en operación." },
    ],
    correcta: "a",
    explicacion:
      "En 5.8.1 la entidad archiva el PIM en el CDE/EDC y transfiere la información relevante (ambientes, redes críticas, equipamiento) hacia el AIM para gestionar la operación y mantenimiento del activo.",
    fuente: "ISO 19650-1/2 (5.8.1) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p58-e2",
    tipo: "detectar",
    titulo: "Detectar una mala práctica en el cierre documental (5.8)",
    enunciado: "Identifica la acción incorrecta al ejecutar el cierre del proyecto de información (5.8).",
    clase: "DIDACTICO",
    contexto: "Cierre de información · Expediente técnico CS I-4 Tingo María (CUI ficticio)",
    fragmentos: [
      { id: "f1", etiqueta: "Acción A", texto: "Pasar el 100 % de contenedores publicados del MIDP al estado Archivado conservando historial de revisiones.", esError: false },
      { id: "f2", etiqueta: "Acción B", texto: "Registrar lecciones aprendidas sobre las reglas IDS más observadas para mejorar el EIR del próximo proyecto.", esError: false },
      { id: "f3", etiqueta: "Acción C", texto: "Eliminar del EDC las versiones previas y los reportes de observaciones para 'ahorrar espacio' y quedarse solo con un PDF.", esError: true },
      { id: "f4", etiqueta: "Acción D", texto: "Evaluar KPIs de cumplimiento del MIDP y tasa de aceptación en primera revisión.", esError: false },
    ],
    explicacion:
      "El estado Archivado en el CDE/EDC existe justamente para preservar la pista de auditoría completa (modelos IFC, revisiones y actas de aceptación), no para borrar historial ni reducir todo a PDFs planos.",
    fuente: "ISO 19650-2 (5.8.1–5.8.2) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p58-e3",
    tipo: "completar",
    titulo: "Cierre del ciclo de información (5.8)",
    enunciado: "Completa los resultados clave de la actividad 5.8.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En 5.8 los contenedores publicados pasan al estado " },
      {
        hueco: "estado",
        etiqueta: "Estado final en el CDE",
        opciones: ["Archivado", "Trabajo en progreso", "Compartido"],
        correcta: "Archivado",
      },
      { texto: " dentro del CDE/EDC (5.8.1), y entidad junto con proveedor registran las " },
      {
        hueco: "lecciones",
        etiqueta: "Producto de mejora continua",
        opciones: ["lecciones aprendidas para futuros proyectos", "penalidades aleatorias", "claves personales"],
        correcta: "lecciones aprendidas para futuros proyectos",
      },
      { texto: " (5.8.2), retroalimentando así la actividad " },
      {
        hueco: "ciclo",
        etiqueta: "Actividad inicial que mejora",
        opciones: ["5.1 Evaluación y necesidad del próximo proyecto", "ninguna, el proceso nunca se repite", "solo el diseño de renders"],
        correcta: "5.1 Evaluación y necesidad del próximo proyecto",
      },
      { texto: "." },
    ],
    explicacion:
      "5.8 cierra el ciclo archivando el PIM (5.8.1) y capturando lecciones aprendidas (5.8.2) que mejoran los PIR, EIR y estándares de información de futuras inversiones (5.1).",
    fuente: "ISO 19650-2 (5.8.1–5.8.2) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p58-e4",
    tipo: "ordenar",
    titulo: "Ciclo completo de los cuatro estados del CDE/EDC",
    enunciado: "Ordena la trayectoria normal de un contenedor de información desde que el especialista lo crea hasta el cierre en 5.8.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "pub", texto: "Publicado — Aceptado y autorizado por la entidad (5.7)" },
      { id: "wip", texto: "Trabajo en progreso (WIP) — Producción interna del autor (5.6)" },
      { id: "arch", texto: "Archivado — Registro histórico de cierre y transferencia (5.8)" },
      { id: "comp", texto: "Compartido — Verificado en QA y disponible para coordinación (5.6)" },
    ],
    ordenCorrecto: ["wip", "comp", "pub", "arch"],
    explicacion:
      "Los cuatro estados del CDE/EDC en ISO 19650 y la Guía Nacional BIM siguen exactamente la progresión: Trabajo en progreso → Compartido → Publicado → Archivado.",
    fuente: "ISO 19650-1 · Guía Nacional BIM (MEF · RD N.° 0003-2023-EF/63.01)",
  },
];
