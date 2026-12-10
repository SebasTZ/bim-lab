import type { Ejercicio } from "./tipos";

export const PRACTICA_5_3: Ejercicio[] = [
  {
    id: "p53-e1",
    tipo: "elegir",
    titulo: "Propósito de la Evaluación de Capacidades y Competencias (CCA)",
    enunciado:
      "Un consultor postula al expediente técnico del Centro de Salud I-4 Tingo María. ¿Para qué sirve la CCA dentro de su respuesta a la licitación (5.3)?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "Para reemplazar los planos de arquitectura en la propuesta económica." },
      { id: "b", texto: "Para demostrar objetivamente que los equipos de tarea cuentan con experiencia, roles, tecnología y capacidad real para cumplir el EIR." },
      { id: "c", texto: "Para autorizar el paso de los modelos a estado Publicado." },
    ],
    correcta: "b",
    explicacion:
      "En 5.3.3 y 5.3.4 el postor evalúa las capacidades y competencias (CCA) de cada equipo de tarea (experiencia en gestión de información, recursos técnicos y disponibilidad) para demostrar solvencia frente al EIR.",
    fuente: "ISO 19650-2 (5.3.3–5.3.4) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p53-e2",
    tipo: "detectar",
    titulo: "Detectar un Pre-BEP deficiente",
    enunciado:
      "Como evaluador técnico de la entidad, revisas cuatro cláusulas del Pre-BEP de un postor. Señala la cláusula inaceptable que genera alto riesgo contractual.",
    clase: "DIDACTICO",
    contexto: "Evaluación de propuesta técnica · Pre-BEP CS I-4 Tingo María (caso ficticio)",
    fragmentos: [
      { id: "f1", etiqueta: "Cláusula 1", texto: "Cada especialidad exportará sus modelos en formato abierto IFC 4 y verificará las reglas del IDS antes de compartir.", esError: false },
      { id: "f2", etiqueta: "Cláusula 2", texto: "Se incluye un plan de movilización de 10 días con capacitación en el EDC y prueba piloto de interoperabilidad.", esError: false },
      { id: "f3", etiqueta: "Cláusula 3", texto: "Los nombres de archivo, la estrategia de federación y los responsables BIM se definirán recién al final del estudio, antes de imprimir planos.", esError: true },
      { id: "f4", etiqueta: "Cláusula 4", texto: "El registro de riesgos contempla la pérdida de propiedades IFC y cruces entre gases medicinales y estructura.", esError: false },
    ],
    explicacion:
      "Postergar la estrategia de federación, los roles y la convención de nombres hasta el final contradice todo el propósito del Pre-BEP: el postor debe declarar desde la oferta cómo gestionará y verificará la información.",
    fuente: "ISO 19650-2 (5.3.2) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p53-e3",
    tipo: "completar",
    titulo: "Diferenciar Pre-BEP y BEP contractual",
    enunciado: "Completa correctamente los documentos y momentos de la respuesta a licitación.",
    clase: "NORMATIVO",
    partes: [
      { texto: "Durante la etapa 5.3, el postor presenta un " },
      {
        hueco: "bep",
        etiqueta: "Tipo de BEP en 5.3",
        opciones: ["Pre-BEP (BEP de oferta)", "BEP archivado", "PIM definitivo"],
        correcta: "Pre-BEP (BEP de oferta)",
      },
      { texto: " acompañado de la evaluación de capacidades (" },
      {
        hueco: "cca",
        etiqueta: "Sigla de evaluación de capacidades",
        opciones: ["CCA", "PIR", "BCF"],
        correcta: "CCA",
      },
      { texto: ") y un plan propuesto de " },
      {
        hueco: "mov",
        etiqueta: "Plan inicial de puesta en marcha",
        opciones: ["movilización", "liquidación de obra", "demolición"],
        correcta: "movilización",
      },
      { texto: "." },
    ],
    explicacion:
      "La respuesta a licitación (5.3) incluye el Pre-BEP (previo a la designación), la CCA del equipo de entrega, el plan de movilización propuesto y el registro de riesgos de entrega.",
    fuente: "ISO 19650-2 (5.3.2–5.3.7) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p53-e4",
    tipo: "ordenar",
    titulo: "Preparación de la respuesta a licitación (5.3)",
    enunciado: "Ordena las tareas que ejecuta el consultor postor al recibir la invitación a licitar.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "compilar", texto: "Compilar e integrar la respuesta a la licitación (5.3.7)" },
      { id: "gestor", texto: "Designar al responsable de gestión de información de la oferta (5.3.1)" },
      { id: "cca", texto: "Evaluar capacidades (CCA), plan de movilización y registro de riesgos (5.3.3–5.3.6)" },
      { id: "prebep", texto: "Elaborar el Pre-BEP respondiendo a cada requisito del EIR (5.3.2)" },
    ],
    ordenCorrecto: ["gestor", "prebep", "cca", "compilar"],
    explicacion:
      "Primero se designa quién lidera la gestión de información (5.3.1), luego se elabora el Pre-BEP (5.3.2), se respalda con la CCA, movilización y riesgos (5.3.3–5.3.6), y finalmente se compila la propuesta (5.3.7).",
    fuente: "ISO 19650-2 (cláusula 5.3)",
  },
];
