import type { Ejercicio } from "./tipos";

export const PRACTICA_5_6: Ejercicio[] = [
  {
    id: "p56-e1",
    tipo: "elegir",
    titulo: "Compuerta entre Trabajo en progreso y Compartido",
    enunciado:
      "Un arquitecto terminó de modelar los ambientes de Consulta Externa en Trabajo en progreso (WIP). ¿Qué condición debe cumplirse antes de promover el archivo a Compartido (5.6.3–5.6.4)?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "Enviarlo primero por correo electrónico para ver si abre en la computadora del supervisor." },
      { id: "b", texto: "Pasar el aseguramiento de calidad (nomenclatura, legibilidad IFC y reglas IDS/LOIN) y contar con aprobación del responsable de especialidad." },
      { id: "c", texto: "Esperar a que la entidad publique la resolución de aprobación del expediente técnico." },
    ],
    correcta: "b",
    explicacion:
      "En 5.6.3 el equipo de tarea realiza el control de calidad (QA) y en 5.6.4 el responsable aprueba el cambio de estado de Trabajo en progreso a Compartido dentro del CDE/EDC.",
    fuente: "ISO 19650-2 (5.6.3–5.6.4) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p56-e2",
    tipo: "detectar",
    titulo: "Detectar el incumplimiento en un reporte de auditoría",
    enunciado:
      "El validador emitió este resumen para `modelo_final_v2.ifc`. Identifica por qué falla la regla R04, de la capa 2 (IDS).",
    clase: "DIDACTICO",
    contexto: "Salida real de bim-lab (samples/modelo_final_v2.ifc): pasan E01, E02, R02 y R05 · fallan N01, R01, R03 (3/4), R04 (3/4), R06 (6/7) y R07 (2/4)",
    fragmentos: [
      { id: "f1", etiqueta: "Diagnóstico A", texto: "El archivo está corrupto y no se pudo abrir con IfcOpenShell.", esError: false },
      { id: "f2", etiqueta: "Diagnóstico B", texto: "El muro 'Muro básico:20 cm' no incluye el conjunto Pset_WallCommon con las propiedades booleanas IsExternal y LoadBearing.", esError: true },
      { id: "f3", etiqueta: "Diagnóstico C", texto: "El archivo no tiene ningún nivel IfcBuildingStorey definido.", esError: false },
    ],
    explicacion:
      "E01 y R02 pasan, así que el archivo abre y tiene niveles. R04 falla en uno de los cuatro muros: a `Muro básico:20 cm` le falta `Pset_WallCommon` (`IsExternal` y `LoadBearing`), y así no se puede responder a la PIR-04.",
    fuente: "samples/modelo_final_v2.ifc · requisitos/LAB01-requisitos.toml",
  },
  {
    id: "p56-e3",
    tipo: "completar",
    titulo: "Coordinación federada y formato BCF en 5.6",
    enunciado: "Completa el flujo de coordinación colaborativa de la actividad 5.6.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En 5.6, cada especialista produce sus contenedores en el estado " },
      {
        hueco: "wip",
        etiqueta: "Estado inicial del CDE",
        opciones: ["Trabajo en progreso (WIP)", "Archivado", "Publicado"],
        correcta: "Trabajo en progreso (WIP)",
      },
      { texto: ". Cuando varias disciplinas pasan a Compartido, el Coordinador BIM las federa y reporta las interferencias usando el estándar abierto " },
      {
        hueco: "bcf",
        etiqueta: "Estándar openBIM de incidencias",
        opciones: ["BCF (BIM Collaboration Format)", "JPEG sin metadatos", "Hoja de asistencia"],
        correcta: "BCF (BIM Collaboration Format)",
      },
      { texto: "." },
    ],
    explicacion:
      "Los autores modelan en Trabajo en progreso, promueven a Compartido tras el QA y gestionan las incidencias de coordinación en formato abierto BCF.",
    fuente: "ISO 19650-2 (5.6.2–5.6.5) · buildingSMART BCF-XML",
  },
  {
    id: "p56-e4",
    tipo: "ordenar",
    titulo: "Ciclo interno de producción colaborativa (5.6)",
    enunciado: "Ordena los pasos que sigue un equipo de tarea para producir y coordinar un contenedor.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "coord", texto: "Revisar el modelo federado y resolver interferencias (5.6.5)" },
      { id: "insumos", texto: "Comprobar disponibilidad de información de referencia en Compartido (5.6.1)" },
      { id: "qa", texto: "Ejecutar aseguramiento de calidad: nombre, contenido y coherencia del modelo (5.6.3)" },
      { id: "generar", texto: "Generar el contenedor en Trabajo en progreso según TIDP y LOIN (5.6.2)" },
      { id: "compartir", texto: "Aprobar y promover el contenedor a Compartido en el EDC (5.6.4)" },
    ],
    ordenCorrecto: ["insumos", "generar", "qa", "compartir", "coord"],
    explicacion:
      "La secuencia normativa de 5.6 es: 5.6.1 verificar insumos, 5.6.2 generar en WIP, 5.6.3 QA, 5.6.4 aprobar para Compartido y 5.6.5 revisión federada.",
    fuente: "ISO 19650-2 (5.6.1–5.6.5)",
  },
  {
    id: "p56-e5",
    tipo: "elegir",
    titulo: "Lo que un IDS no puede ver",
    enunciado:
      "Un modelo trae 57 muros y todos se llaman `MUR-001`. La regla R03 exige el patrón `MUR-###` y pasa en los 57. ¿Qué concluyes?",
    clase: "DIDACTICO",
    opciones: [
      { id: "a", texto: "El modelo está bien: si el IDS aprueba, no hay nada más que revisar." },
      { id: "b", texto: "El IDS evalúa cada elemento por separado. La repetición se detecta con una regla que mira el modelo completo." },
      { id: "c", texto: "El patrón está mal escrito: con otra expresión regular, el IDS detectaría los repetidos." },
    ],
    correcta: "b",
    explicacion:
      "Cada muro cumple el patrón, así que ninguna expresión regular lo resuelve. Comparar unos elementos con otros es trabajo de la capa 3: en bim-lab lo hace R07 (`valor_unico`). Pruébalo en el caso guiado del laboratorio con «El atajo».",
    fuente: "requisitos/LAB01-requisitos.toml (R03 y R07) · validator/coherencia.py",
  },
];
