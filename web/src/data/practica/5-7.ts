import type { Ejercicio } from "./tipos";

export const PRACTICA_5_7: Ejercicio[] = [
  {
    id: "p57-e1",
    tipo: "elegir",
    titulo: "Cuándo pasa un contenedor al estado Publicado",
    enunciado:
      "El consultor entrega el modelo de arquitectura del hito H-03. Cumple 15 de las 16 reglas del caso: falla R12, porque 2 muros no dicen si son portantes. ¿Qué debe hacer la entidad en 5.7?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "Pasarlo a Publicado de todas formas y pedirle por correo que lo corrija después." },
      { id: "b", texto: "Rechazar/observar la entrega con el reporte trazado a la PIR y devolver el contenedor a Trabajo en progreso hasta que cumpla el 100 % del EIR/IDS." },
      { id: "c", texto: "Editar el archivo .ids para borrar la regla R12 y forzar el aprobado." },
    ],
    correcta: "b",
    explicacion:
      "En 5.7.3–5.7.4 la Parte que designa solo autoriza el paso a Publicado cuando el modelo cumple los requisitos del EIR. Si hay fallos, se rechaza con observaciones objetivas para corrección y nueva revisión en WIP.",
    fuente: "ISO 19650-2 (5.7.3–5.7.4) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p57-e2",
    tipo: "detectar",
    titulo: "Detectar una decisión incorrecta de gobernanza en 5.7",
    enunciado: "Revisa cuatro afirmaciones sobre la entrega del modelo de información (5.7) y selecciona la incorrecta.",
    clase: "NORMATIVO",
    contexto: "Reglas de aceptación de entregables en el EDC · Actividad 5.7",
    fragmentos: [
      { id: "f1", etiqueta: "Afirmación A", texto: "Antes de enviar a la entidad, el Gestor BIM revisa y autoriza el envío del paquete completo (5.7.2).", esError: false },
      { id: "f2", etiqueta: "Afirmación B", texto: "El proveedor puede cambiar por sí mismo el estado de sus archivos a Publicado sin autorización de la entidad.", esError: true },
      { id: "f3", etiqueta: "Afirmación C", texto: "La entidad verifica el modelo contra el EIR, el MIDP y los criterios de aceptación pactados (5.7.3).", esError: false },
      { id: "f4", etiqueta: "Afirmación D", texto: "Cuando se rechaza una entrega, se entregan observaciones trazables para corregir en una nueva revisión.", esError: false },
    ],
    explicacion:
      "La autorización hacia el estado Publicado corresponde exclusivamente a la Parte que designa (entidad pública), nunca de forma unilateral por el proveedor.",
    fuente: "ISO 19650-2 (5.7.3–5.7.4) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p57-e3",
    tipo: "completar",
    titulo: "Transiciones de estado en la compuerta 5.7",
    enunciado: "Completa los estados del CDE/EDC involucrados en la aceptación o rechazo de un entregable.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En 5.7 la entidad recibe los contenedores en estado " },
      {
        hueco: "entrada",
        etiqueta: "Estado de entrada a 5.7",
        opciones: ["Compartido", "Archivado", "No iniciado"],
        correcta: "Compartido",
      },
      { texto: ". Si el entregable aprueba la auditoría contra el EIR/IDS, la entidad autoriza su paso a " },
      {
        hueco: "aprueba",
        etiqueta: "Estado cuando aprueba",
        opciones: ["Publicado", "Trabajo en progreso", "Borrador local"],
        correcta: "Publicado",
      },
      { texto: "; si presenta incumplimientos, se observa y regresa a " },
      {
        hueco: "falla",
        etiqueta: "Estado cuando se observa",
        opciones: ["Trabajo en progreso (WIP)", "Archivado", "Publicado"],
        correcta: "Trabajo en progreso (WIP)",
      },
      { texto: "." },
    ],
    explicacion:
      "Los contenedores llegan a 5.7 desde Compartido; solo si cumplen el EIR/IDS pasan a Publicado. Ante observaciones regresan a Trabajo en progreso para generar una nueva revisión.",
    fuente: "ISO 19650-1/2 · Guía Nacional BIM (MEF)",
  },
  {
    id: "p57-e4",
    tipo: "ordenar",
    titulo: "Flujo de entrega y aceptación (5.7)",
    enunciado: "Ordena las subactividades de la entrega del modelo de información de inicio a fin.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "entidad", texto: "La Parte que designa revisa y acepta el modelo (pasa a Publicado · 5.7.3–5.7.4)" },
      { id: "someter", texto: "Los equipos someten su información para autorización del Gestor BIM (5.7.1)" },
      { id: "autorizar", texto: "La Parte designada principal revisa completitud y eleva a la entidad (5.7.2)" },
    ],
    ordenCorrecto: ["someter", "autorizar", "entidad"],
    explicacion:
      "5.7 sigue tres escalones: 5.7.1 envío interno para autorización, 5.7.2 revisión/autorización de la Parte designada principal, y 5.7.3–5.7.4 revisión y aceptación formal de la Parte que designa.",
    fuente: "ISO 19650-2 (5.7.1–5.7.4)",
  },
  {
    id: "p57-e5",
    tipo: "elegir",
    titulo: "Un modelo aprobado no siempre cierra el hito",
    enunciado:
      "Para el hito H-04, el MIDP programa varios modelos IFC. Solo llegó el de arquitectura, que cumple 16 de 16 reglas. Además, nadie verificó todavía el acta de validación del área usuaria (R13, revisión manual). ¿Qué puede hacer la entidad?",
    clase: "DIDACTICO",
    opciones: [
      { id: "a", texto: "Cerrar el hito: el modelo recibido cumple todas las reglas." },
      { id: "b", texto: "Verificar R13, publicar el modelo de arquitectura si corresponde y mantener abierto el hito hasta que lleguen los demás." },
      { id: "c", texto: "Rechazar el modelo de arquitectura, porque faltan los de las otras especialidades." },
    ],
    correcta: "b",
    explicacion:
      "Son tres preguntas distintas: si el contenedor cumple (las reglas), si alguien revisó lo que ninguna regla puede ver (R13) y si llegó todo lo programado (el MIDP). Cada contenedor se acepta por separado, pero el hito se cierra completo.",
    fuente: "ISO 19650-2 (5.7.3–5.7.4) · requisitos/CSTM-midp.toml",
  },
];
