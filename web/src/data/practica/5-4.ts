import type { Ejercicio } from "./tipos";

export const PRACTICA_5_4: Ejercicio[] = [
  {
    id: "p54-e1",
    tipo: "elegir",
    titulo: "Relación entre TIDP y MIDP",
    enunciado:
      "Al iniciar el contrato del expediente técnico CS I-4 Tingo María (5.4), cada especialidad prepara su lista de entregables. ¿Cómo se relacionan el TIDP y el MIDP?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "Son sinónimos: el MIDP es solo la versión en PDF del TIDP de arquitectura." },
      { id: "b", texto: "Cada equipo de tarea elabora su TIDP (por especialidad) y el Gestor BIM consolida todos los TIDP en el MIDP maestro del proyecto." },
      { id: "c", texto: "El MIDP lo redacta la entidad en 5.1 antes de licitar y nunca se actualiza." },
    ],
    correcta: "b",
    explicacion:
      "En 5.4.4 cada equipo de tarea establece su TIDP (Programa de Desarrollo de Información por Tarea) y en 5.4.5 la Parte designada principal consolida todos los TIDP en el MIDP (Programa General de Desarrollo de la Información).",
    fuente: "ISO 19650-2 (5.4.4–5.4.5) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p54-e2",
    tipo: "detectar",
    titulo: "Detectar un error de consistencia en el MIDP",
    enunciado:
      "Revisas un extracto del MIDP del caso CS I-4 Tingo María (CSTM) antes de aprobarlo en H-01. Detecta la fila que presenta un error grave de gestión de información.",
    clase: "PROPUESTA",
    contexto: "Revisión de MIDP consolidado · Caso ficticio CSTM (29 paquetes EDT)",
    fragmentos: [
      { id: "f1", etiqueta: "Fila 1", texto: "EDT 1.2.1 · Topografía · Contenedor CSTM-CONS-ZZ-ZZ-RP-G-0001 · Hito H-02 · Resp: Topógrafo", esError: false },
      { id: "f2", etiqueta: "Fila 2", texto: "EDT 1.4.2 · Modelo estructural · Contenedor CSTM-CONS-B01-ZZ-M3-S-0001 · Hito H-04 · Resp: Ing. estructural", esError: false },
      { id: "f3", etiqueta: "Fila 3", texto: "EDT 1.7.1 · Gases medicinales · Contenedor CSTM-CONS-B01-ZZ-M3-S-0001 (mismo código que Estructuras) · Sin fecha ni responsable", esError: true },
      { id: "f4", etiqueta: "Fila 4", texto: "EDT 1.9.1 · Modelo federado · Contenedor CSTM-CONS-ZZ-ZZ-M3-Z-0001 · Hito H-05 · Resp: Coordinador BIM", esError: false },
    ],
    explicacion:
      "Cada contenedor en el CDE/EDC debe tener un identificador único y coherente con su disciplina (para Gases medicinales corresponde disciplina M, ej. CSTM-CONS-B01-ZZ-M3-M-0001), además de responsable y fecha/hito definidos.",
    fuente: "ISO 19650-2 (5.4.5) · Convención de nombres del caso CSTM",
  },
  {
    id: "p54-e3",
    tipo: "completar",
    titulo: "Terminología ISO 19650-2 vs. Guía Nacional BIM en 5.4",
    enunciado: "Completa los documentos que se formalizan en la actividad 5.4.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En la Guía Nacional BIM del MEF, la actividad 5.4 (Nombramiento en ISO) suele denominarse " },
      {
        hueco: "mef",
        etiqueta: "Nombre equivalente en MEF",
        opciones: ["Designación / Contratación", "Cierre del activo", "Operación y mantenimiento"],
        correcta: "Designación / Contratación",
      },
      { texto: ". En ella el Pre-BEP se convierte en " },
      {
        hueco: "bep",
        etiqueta: "Versión aprobada del BEP",
        opciones: ["BEP contractual confirmado", "Estudio de preinversión", "Acta de demolición"],
        correcta: "BEP contractual confirmado",
      },
      { texto: " y se asignan entregables por rol en la " },
      {
        hueco: "mr",
        etiqueta: "Matriz de asignación",
        opciones: ["Matriz de Responsabilidades (MR)", "Lista de compras", "Hoja de asistencia"],
        correcta: "Matriz de Responsabilidades (MR)",
      },
      { texto: "." },
    ],
    explicacion:
      "En 5.4 (Nombramiento / Designación) se confirma el BEP contractual, se formaliza la Matriz de Responsabilidades detallada y se aprueban los TIDP y el MIDP.",
    fuente: "Guía Nacional BIM (MEF · RD N.° 0003-2023-EF/63.01) e ISO 19650-2",
  },
  {
    id: "p54-e4",
    tipo: "ordenar",
    titulo: "Secuencia para armar la programación de entregas en 5.4",
    enunciado: "Ordena los pasos desde la adjudicación hasta tener el MIDP listo para movilización.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "midp", texto: "Consolidar todos los TIDP en el MIDP maestro alineado a hitos (5.4.5)" },
      { id: "bep", texto: "Confirmar el Plan de Ejecución BIM contractual con la entidad (5.4.1)" },
      { id: "tidp", texto: "Elaborar cada TIDP por especialidad desde los paquetes de la EDT (5.4.4)" },
      { id: "mr", texto: "Establecer la Matriz de Responsabilidades detallada (5.4.2)" },
    ],
    ordenCorrecto: ["bep", "mr", "tidp", "midp"],
    explicacion:
      "Primero se confirma el BEP (5.4.1), luego se detalla quién responde por qué en la Matriz de Responsabilidades (5.4.2), cada disciplina arma su TIDP (5.4.4) y el Gestor BIM los consolida en el MIDP (5.4.5).",
    fuente: "ISO 19650-2 (cláusula 5.4)",
  },
];
