import type { Ejercicio } from "./tipos";

export const PRACTICA_5_2: Ejercicio[] = [
  {
    id: "p52-e1",
    tipo: "elegir",
    titulo: "Qué expresa el archivo .ids dentro del EIR",
    enunciado:
      "En la licitación del expediente técnico CS I-4 Tingo María (5.2), la entidad incluye un archivo IDS 1.0 junto al EIR. ¿Qué parte del EIR puede verificar automáticamente un archivo .ids?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "El nombre del archivo .ifc, los permisos del CDE y las penalidades contractuales." },
      { id: "b", texto: "El contenido estructurado del modelo IFC: clases/entidades, atributos, PropertySets, tipos de dato y patrones." },
      { id: "c", texto: "La calidad estética de los renders arquitectónicos y el costo de los honorarios." },
    ],
    correcta: "b",
    explicacion:
      "IDS 1.0 (buildingSMART) describe y verifica automáticamente el contenido interno de un archivo IFC (entidades, atributos, propiedades, materiales, clasificaciones). No evalúa el nombre del archivo (por eso en bim-lab la nomenclatura vive en la capa 1 con lab.toml) ni cláusulas administrativas.",
    fuente: "buildingSMART IDS 1.0 · README de bim-lab",
  },
  {
    id: "p52-e2",
    tipo: "detectar",
    titulo: "Detectar la mala práctica en la gestión del .ids",
    enunciado:
      "Un analista necesita agregar una regla de elevación de niveles (R05) antes de publicar el paquete de licitación. Detecta la acción incorrecta que rompe la trazabilidad PIR → EIR → IDS.",
    clase: "DIDACTICO",
    contexto: "Flujo de mantenimiento de requisitos en bim-lab (requisitos/*.toml → ids/*.ids)",
    fragmentos: [
      { id: "f1", etiqueta: "Paso A", texto: "Registrar la necesidad PIR-05 en [[necesidad]] de la matriz TOML.", esError: false },
      { id: "f2", etiqueta: "Paso B", texto: "Agregar el requisito R05 en [[requisito]] apuntando a responde_a = 'PIR-05'.", esError: false },
      { id: "f3", etiqueta: "Paso C", texto: "Abrir directamente el archivo .ids en un editor XML y escribir la regla a mano sin tocar la matriz TOML.", esError: true },
      { id: "f4", etiqueta: "Paso D", texto: "Ejecutar generar_ids.py --check para confirmar que el .ids coincide exactamente con la matriz maestra.", esError: false },
    ],
    explicacion:
      "El .ids es un derivado reproducible, nunca se edita a mano. Editarlo directamente rompe la trazabilidad hacia la PIR y hará fallar generar_ids.py --check.",
    fuente: "Arquitectura de matriz maestra (requisitos/LAB01-requisitos.toml)",
  },
  {
    id: "p52-e3",
    tipo: "completar",
    titulo: "Componentes de la invitación a licitar (5.2)",
    enunciado: "Completa los elementos clave que la entidad compila en la actividad 5.2 según ISO 19650-2.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En 5.2 la entidad traduce las PIR en " },
      {
        hueco: "eir",
        etiqueta: "Documento de intercambio de información",
        opciones: ["EIR (Requisitos de Intercambio de Información)", "TIDP de cada especialista", "Reporte de interferencias BCF"],
        correcta: "EIR (Requisitos de Intercambio de Información)",
      },
      { texto: ", precisa para cada entregable su " },
      {
        hueco: "loin",
        etiqueta: "Nivel de información",
        opciones: ["LOIN (Nivel de Información Necesaria)", "Render fotorrealista obligatorio", "Marca comercial de software"],
        correcta: "LOIN (Nivel de Información Necesaria)",
      },
      { texto: " y define los criterios con los que evaluará el " },
      {
        hueco: "resp",
        etiqueta: "Documento que presentará el postor en 5.3",
        opciones: ["Pre-BEP y la CCA del postor", "Archivo PIM cerrado", "Acta de recepción de obra"],
        correcta: "Pre-BEP y la CCA del postor",
      },
      { texto: "." },
    ],
    explicacion:
      "La invitación a licitar (5.2) compila el EIR con su LOIN por hito, la información de referencia y los criterios para evaluar la respuesta del postor (Pre-BEP y CCA en 5.3).",
    fuente: "ISO 19650-2 (5.2.1–5.2.4) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p52-e4",
    tipo: "ordenar",
    titulo: "Secuencia interna de la actividad 5.2",
    enunciado: "Ordena los pasos que sigue la entidad para emitir una licitación con requisitos BIM claros.",
    clase: "NORMATIVO",
    itemsIniciales: [
      { id: "compilar", texto: "Compilar el paquete de invitación a licitar (TDR + EIR + anexos)" },
      { id: "eir", texto: "Establecer el EIR a partir de los PIR y definir LOIN y fechas de entrega" },
      { id: "criterios", texto: "Definir requisitos de respuesta (Pre-BEP/CCA) y criterios de evaluación" },
      { id: "ref", texto: "Reunir información de referencia y recursos compartidos para postores" },
    ],
    ordenCorrecto: ["eir", "ref", "criterios", "compilar"],
    explicacion:
      "ISO 19650-2 ordena 5.2 en: 5.2.1 establecer EIR, 5.2.2 reunir información de referencia, 5.2.3 fijar requisitos y criterios de respuesta a licitación, y 5.2.4 compilar la invitación a licitar.",
    fuente: "ISO 19650-2 (cláusula 5.2)",
  },
  {
    id: "p52-e5",
    tipo: "completar",
    titulo: "Quién verifica cada requisito",
    enunciado: "Asigna cada requisito del Centro de Salud a quien lo puede verificar.",
    clase: "DIDACTICO",
    partes: [
      { texto: "«Todo ambiente lleva código, nombre y UPSS» lo verifica " },
      {
        hueco: "ids",
        etiqueta: "Ambientes identificados",
        opciones: ["una regla del .ids", "una regla que mira el modelo completo", "una persona"],
        correcta: "una regla del .ids",
      },
      { texto: ". «Dos ambientes no pueden llevar el mismo código» lo verifica " },
      {
        hueco: "coherencia",
        etiqueta: "Códigos sin repetir",
        opciones: ["una regla del .ids", "una regla que mira el modelo completo", "una persona"],
        correcta: "una regla que mira el modelo completo",
      },
      { texto: ". «El área usuaria validó la distribución» lo verifica " },
      {
        hueco: "manual",
        etiqueta: "Validación del área usuaria",
        opciones: ["una regla del .ids", "una regla que mira el modelo completo", "una persona"],
        correcta: "una persona",
      },
      { texto: "." },
    ],
    explicacion:
      "Un IDS pregunta algo a cada elemento por separado. Comparar elementos entre sí exige recorrer el modelo completo, y una decisión del área usuaria no está en el IFC. Lo importante es que los tres queden escritos en la misma matriz: así nadie da por revisado lo que ninguna regla cubre.",
    fuente: "requisitos/CSTM-requisitos.toml (R02, R04 y R13)",
  },
];
