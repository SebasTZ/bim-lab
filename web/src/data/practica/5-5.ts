import type { Ejercicio } from "./tipos";

export const PRACTICA_5_5: Ejercicio[] = [
  {
    id: "p55-e1",
    tipo: "elegir",
    titulo: "Objetivo de la prueba de interoperabilidad en 5.5",
    enunciado:
      "¿Por qué ISO 19650-2 exige probar los métodos, tecnología y el intercambio de información durante la Movilización (5.5) antes de comenzar el diseño detallado?",
    clase: "NORMATIVO",
    opciones: [
      { id: "a", texto: "Para detectar y corregir fallos de exportación IFC, nombres, coordenadas y permisos del EDC antes de invertir semanas de modelado." },
      { id: "b", texto: "Para reemplazar la entrega final del expediente técnico." },
      { id: "c", texto: "Porque el software de autoría solo permite exportar un archivo IFC al mes." },
    ],
    correcta: "a",
    explicacion:
      "La movilización (5.5.1–5.5.3) verifica personas, tecnología y procedimientos en pequeño para prevenir errores sistémicos durante toda la producción colaborativa (5.6).",
    fuente: "ISO 19650-2 (cláusula 5.5) · Guía Nacional BIM (MEF)",
  },
  {
    id: "p55-e2",
    tipo: "detectar",
    titulo: "Detectar el nombre de contenedor inválido",
    enunciado:
      "Según la convención del caso CS I-4 Tingo María (`Proyecto-Originador-Volumen-Nivel-Tipo-Disciplina-Número`, ej. `CSTM-CONS-B01-ZZ-M3-A-0001.ifc`), detecta cuál de los cuatro archivos será rechazado por la capa 1 (N01).",
    clase: "PROPUESTA",
    contexto: "Prueba de nomenclatura en Movilización (5.5) · Caso ficticio CSTM",
    fragmentos: [
      { id: "f1", etiqueta: "Archivo 1", texto: "CSTM-CONS-B01-ZZ-M3-A-0001.ifc", esError: false },
      { id: "f2", etiqueta: "Archivo 2", texto: "CSTM-CONS-B01-01-M3-M-0002.ifc", esError: false },
      { id: "f3", etiqueta: "Archivo 3", texto: "CSTM_ARQ_bloque1_final_v2.ifc", esError: true },
      { id: "f4", etiqueta: "Archivo 4", texto: "CSTM-CONS-ZZ-ZZ-M3-Z-0001.ifc", esError: false },
    ],
    explicacion:
      "`CSTM_ARQ_bloque1_final_v2.ifc` usa guiones bajos en vez de `-`, solo tiene 1 segmento al dividir por `-`, incluye palabras prohibidas como `final_v2` y no respeta los 7 campos acordados en el BEP.",
    fuente: "Capa 1 (validator/naming.py) · Convención CSTM del PDP",
  },
  {
    id: "p55-e3",
    tipo: "completar",
    titulo: "Tres pilares de la Movilización (5.5)",
    enunciado: "Completa las tres subactividades de la etapa de Movilización según ISO 19650-2.",
    clase: "NORMATIVO",
    partes: [
      { texto: "En 5.5 el equipo ejecuta tres frentes: (1) movilizar " },
      {
        hueco: "rec",
        etiqueta: "Subactividad 5.5.1",
        opciones: ["recursos y capacitación", "licitaciones futuras", "liquidaciones de obra"],
        correcta: "recursos y capacitación",
      },
      { texto: ", (2) movilizar la " },
      {
        hueco: "ti",
        etiqueta: "Subactividad 5.5.2",
        opciones: ["tecnología de la información y accesos al EDC", "maquinaria pesada de excavación", "compra de mobiliario"],
        correcta: "tecnología de la información y accesos al EDC",
      },
      { texto: ", y (3) probar los " },
      {
        hueco: "met",
        etiqueta: "Subactividad 5.5.3",
        opciones: ["métodos de producción, nomenclatura e IDS", "pagos de valorizaciones", "contratos de mantenimiento"],
        correcta: "métodos de producción, nomenclatura e IDS",
      },
      { texto: "." },
    ],
    explicacion:
      "ISO 19650-2 divide 5.5 en: 5.5.1 movilizar recursos, 5.5.2 movilizar tecnología de la información y 5.5.3 probar métodos y procedimientos de producción de información.",
    fuente: "ISO 19650-2 (5.5.1–5.5.3)",
  },
  {
    id: "p55-e4",
    tipo: "ordenar",
    titulo: "Secuencia de una prueba piloto en 5.5",
    enunciado: "Ordena el flujo correcto para validar el entorno openBIM antes del Entregable 1.",
    clase: "DIDACTICO",
    itemsIniciales: [
      { id: "ajustar", texto: "Ajustar perfiles de exportación IFC hasta lograr 100 % PASS en la prueba piloto" },
      { id: "accesos", texto: "Configurar cuentas, permisos y estados en el EDC" },
      { id: "validar", texto: "Correr el validador (nomenclatura + IDS) sobre el archivo IFC piloto" },
      { id: "exportar", texto: "Exportar un modelo piloto mínimo desde cada software de autoría" },
    ],
    ordenCorrecto: ["accesos", "exportar", "validar", "ajustar"],
    explicacion:
      "Primero se habilitan accesos/EDC, luego se exporta un IFC piloto, se corre la validación de contenedor + IDS y se afinan las plantillas de exportación antes de producir a escala.",
    fuente: "ISO 19650-2 (5.5.2–5.5.3) · Flujo openBIM",
  },
];
