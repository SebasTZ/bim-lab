import type { Ejercicio } from "./tipos";

export const PRACTICA_5_1: Ejercicio[] = [
  {
    id: "p51-e1",
    tipo: "ordenar",
    titulo: "Cadena documental de requisitos",
    enunciado:
      "Ordena de arriba hacia abajo la secuencia lógica desde la estrategia institucional hasta la regla verificable por máquina sobre el modelo IFC.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "ids", texto: "IDS — Especificación de entrega ejecutable sobre el archivo .ifc" },
      { id: "pir", texto: "PIR — Requisitos de Información del Proyecto (preguntas para decidir en cada hito · 5.1)" },
      { id: "oir", texto: "OIR / AIR — Requisitos de Información de la Organización y del Activo" },
      { id: "eir", texto: "EIR — Requisitos de Intercambio de Información para licitar y contratar (5.2)" },
    ],
    ordenCorrecto: ["oir", "pir", "eir", "ids"],
    explicacion:
      "ISO 19650 y la Guía Nacional BIM encadenan los requisitos de lo estratégico a lo operativo: OIR y AIR alimentan a los PIR del proyecto (5.1); estos se traducen en EIR al invitar a licitar (5.2); y parte del EIR se expresa como reglas verificables en un archivo IDS 1.0.",
    fuente: "Guía Nacional BIM (MEF · RD N.° 0003-2023-EF/63.01) e ISO 19650-1/2",
  },
  {
    id: "p51-e2",
    tipo: "elegir",
    titulo: "Qué documento corresponde a 5.1 Evaluación y necesidad",
    enunciado:
      "Antes de publicar los Términos de Referencia del expediente técnico del Centro de Salud I-4 Tingo María, ¿cuál de estos entregables DEBE establecer la entidad dentro de la actividad 5.1?",
    clase: "NORMATIVO",
    opciones: [
      {
        id: "a",
        texto: "El Plan de Ejecución BIM contractual (BEP) y los TIDP de cada especialista.",
      },
      {
        id: "b",
        texto: "Los Requisitos de Información del Proyecto (PIR), los hitos de entrega, el estándar de información y la configuración del CDE/EDC.",
      },
      {
        id: "c",
        texto: "La evaluación de capacidades y competencias (CCA) del equipo consultor postor.",
      },
      {
        id: "d",
        texto: "El reporte federado de interferencias en formato BCF del Entregable 2.",
      },
    ],
    correcta: "b",
    explicacion:
      "En 5.1 la Parte que designa (entidad) establece las bases del proyecto: PIR (5.1.2), hitos (5.1.3), estándar de información (5.1.4), métodos/recursos (5.1.5–5.1.6), CDE/EDC (5.1.7) y protocolo (5.1.8). El CCA corresponde a 5.3, el BEP contractual y los TIDP a 5.4, y la coordinación BCF a 5.6.",
    fuente: "ISO 19650-2 (cláusula 5.1) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p51-e3",
    tipo: "detectar",
    titulo: "Detectar el error en una matriz PIR",
    enunciado:
      "Un equipo redactó cuatro filas para los PIR del Centro de Salud I-4 (caso ficticio). Selecciona la fila que NO corresponde a una PIR bien formulada porque prescribe herramienta/geometría en lugar de una necesidad de decisión.",
    clase: "DIDACTICO",
    contexto: "Borrador de necesidades de información · Expediente técnico CS I-4 Tingo María (CUI ficticio 2550234)",
    fragmentos: [
      {
        id: "f1",
        etiqueta: "Fila A",
        texto: "¿Cada ambiente asistencial declara su UPSS y código según el programa médico arquitectónico? → Decisión: verificar cobertura de cartera de servicios en el anteproyecto.",
        esError: false,
      },
      {
        id: "f2",
        etiqueta: "Fila B",
        texto: "El consultor debe modelar todo el centro de salud en Revit 2026 con nivel LOD 400 y render fotorrealista de cada consultorio.",
        esError: true,
      },
      {
        id: "f3",
        etiqueta: "Fila C",
        texto: "¿Cuál es la elevación de cada piso y nivel de techo del bloque asistencial? → Decisión: compatibilizar arquitectura con estructuras e instalaciones.",
        esError: false,
      },
      {
        id: "f4",
        etiqueta: "Fila D",
        texto: "¿Qué equipamiento biomédico y electromecánico corresponde a cada ambiente? → Decisión: validar puntos eléctricos, sanitarios y de gases medicinales.",
        esError: false,
      },
    ],
    explicacion:
      "La Fila B comete dos errores clásicos: exige un software propietario (en contra del enfoque openBIM) y pide 'LOD 400 + renders' sin vincularlo a ninguna decisión de la entidad. Una PIR expresa qué pregunta necesita responder la entidad en un hito; los formatos abiertos (IFC) y propiedades verificables se detallan luego en el EIR/IDS.",
    fuente: "Principio de Nivel de Información Necesaria (LOIN) · Guía Nacional BIM / ISO 19650-1",
  },
  {
    id: "p51-e4",
    tipo: "completar",
    titulo: "Completar roles y equivalencias ISO 19650 / Plan BIM Perú",
    enunciado:
      "Completa el enunciado sobre la actividad 5.1 diferenciando la terminología de ISO 19650-2, la Guía Nacional BIM (MEF) y el papel de Git.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En la actividad 5.1, quien formula los PIR y configura el entorno colaborativo es la " },
      {
        hueco: "actor",
        etiqueta: "Actor responsable en 5.1",
        opciones: [
          "Parte que designa (Entidad pública)",
          "Parte designada principal (Consultor)",
          "Supervisión de obra",
        ],
        correcta: "Parte que designa (Entidad pública)",
      },
      { texto: ". En la Guía Nacional BIM del MEF, el CDE se denomina " },
      {
        hueco: "cde",
        etiqueta: "Equivalencia del CDE en Plan BIM Perú",
        opciones: [
          "EDC (Entorno de Datos Comunes)",
          "Repositorio Git institucional",
          "Carpeta compartida de entregas finales",
        ],
        correcta: "EDC (Entorno de Datos Comunes)",
      },
      { texto: ", y las necesidades de información de establecimientos I-4 deben amarrarse en un proyecto real a " },
      {
        hueco: "norma",
        etiqueta: "Norma sectorial aplicable",
        opciones: [
          "la NTS N° 113-MINSA/DGIEM-V.01 y el RNE",
          "una plantilla informal del modelador",
          "un estándar privado sin vigencia legal",
        ],
        correcta: "la NTS N° 113-MINSA/DGIEM-V.01 y el RNE",
      },
      { texto: "." },
    ],
    explicacion:
      "En 5.1 actúa la Parte que designa (entidad pública), el CDE equivale al EDC en la Guía Nacional BIM, y en infraestructura de salud de primer nivel (I-4) las necesidades técnicas se sustentan en la NTS N° 113-MINSA/DGIEM-V.01 (RM N.° 045-2015-MINSA) y el RNE.",
    fuente: "MEF RD N.° 0003-2023-EF/63.01 · MINSA RM N.° 045-2015-MINSA",
  },
  {
    id: "p51-e5",
    tipo: "elegir",
    titulo: "Git vs. CDE en la actividad 5.1",
    enunciado:
      "Tu equipo ya tiene un repositorio Git con versionado semántico (tags v0.3.0, v0.4.0) para las matrices TOML y los archivos .ids. ¿Significa eso que ya cumpliste la subactividad 5.1.7 (establecer el CDE del proyecto)?",
    clase: "DIDACTICO",
    opciones: [
      {
        id: "a",
        texto: "Sí: basta con crear cuatro ramas en Git llamadas WIP, Shared, Published y Archived.",
      },
      {
        id: "b",
        texto: "No: Git versiona código y líneas base de reglas, pero el CDE/EDC es el sistema institucional que controla estados, permisos y aprobaciones de contenedores de información.",
      },
      {
        id: "c",
        texto: "Sí, siempre que los modelos .ifc pesen menos de 100 MB.",
      },
    ],
    correcta: "b",
    explicacion:
      "Git es excelente para versionar datos textuales (como lab.toml y matrices PIR/EIR) y fijar líneas base con tags anotados, pero no sustituye al CDE/EDC institucional ni se deben versionar binarios pesados o simular el CDE mediante carpetas o ramas de Git.",
    fuente: "ISO 19650-1/2 (gestión en el CDE) · Arquitectura de bim-lab",
  },
];
