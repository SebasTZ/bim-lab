import type { Ejercicio } from "./tipos";

export const PRACTICA_PMO_GOREHCO: Ejercicio[] = [
  {
    id: "pmo-e1",
    tipo: "detectar",
    titulo: "Detectar un «Falso Verde» en la Matriz 4 (Bitácora narrativa)",
    enunciado:
      "En la cartera de 12 proyectos, dos inversiones reportan semáforo oficial «Verde», pero su bitácora de las últimas 3 semanas revela un cambio de alcance no formalizado. Selecciona el fragmento que evidencia ese riesgo oculto.",
    clase: "DIDACTICO",
    contexto: "Matriz 4 · CUI 9900003 (Centro de Salud Caso 03 · Preinversión · Semáforo reportado: Verde)",
    fragmentos: [
      {
        id: "f1",
        etiqueta: "Semana 1",
        texto: "Avance conforme al cronograma; desviación menor de +4 días frente a 90 días planificados.",
        esError: false,
      },
      {
        id: "f2",
        etiqueta: "Semana 2",
        texto: "DIRESA sugiere evaluar la ampliación de la cartera de servicios a un banco de sangre tipo I.",
        esError: false,
      },
      {
        id: "f3",
        etiqueta: "Semana 3",
        texto: "Se incluye área de banco de sangre en planos arquitectónicos sin haber actualizado el programa médico funcional ni el presupuesto.",
        esError: true,
      },
      {
        id: "f4",
        etiqueta: "Flujo Lean",
        texto: "Eficiencia de flujo de 75,0 % (12 días activos y 4 días en cola), con WIP de 4 proyectos en UF - GRDS.",
        esError: false,
      },
    ],
    explicacion:
      "Modificar planos sin actualizar el PMF ni el presupuesto introduce un cambio de alcance no controlado (scope creep). Aunque el avance y plazo figuren en Verde, la PMO debe recalcularlo a alerta de «Falso Verde» y exigir control de cambios en el CDE antes de declarar la viabilidad.",
    fuente: "Dataset de ejercicio del curso (Matriz 4) · Control de cambios ISO 19650",
  },
  {
    id: "pmo-e2",
    tipo: "elegir",
    titulo: "Reglas de disparo del Centro de Alertas Tempranas",
    enunciado:
      "Para pasar de un tablero descriptivo a uno preventivo, ¿cuál de las siguientes condiciones dispara automáticamente una alerta roja en el sistema semáforo inteligente de la PMO-BIM?",
    clase: "DIDACTICO",
    opciones: [
      {
        id: "a",
        texto: "SPI(t) < 0,88, o PPC semanal < 75 % dos semanas consecutivas, o un riesgo BIM con severidad (P × I) ≥ 15.",
      },
      {
        id: "b",
        texto: "Solo cuando el contratista solicita formalmente una ampliación de plazo después de vencer el contrato.",
      },
      {
        id: "c",
        texto: "Únicamente cuando el avance financiero supera el 90 % en la etapa de liquidación.",
      },
    ],
    correcta: "a",
    explicacion:
      "Las tres reglas predictivas combinan desempeño de plazo (SPI < 0,88), confiabilidad de la programación semanal Lean (PPC < 75 % dos semanas seguidas) y exposición de riesgo BIM (severidad ≥ 15), asignando plazo máximo de intervención y funcionario responsable.",
    fuente: "Reglas de negocio PMO-EGP · Last Planner System / EVM",
  },
  {
    id: "pmo-e3",
    tipo: "elegir",
    titulo: "Interpretar correctamente el CPI y la brecha físico-financiera",
    enunciado:
      "En la Matriz 1, el proyecto CUI 9900004 (carretera Caso 04, etapa Transición de Preinversión a ET) tiene 100 % de avance físico y 15 % de avance financiero (brecha +85 % y relación físico/financiero = 6,67). ¿Qué indica realmente esta cifra?",
    clase: "DIDACTICO",
    opciones: [
      {
        id: "a",
        texto: "Que el proyecto ahorró 85 % del presupuesto total y no necesita recursos adicionales.",
      },
      {
        id: "b",
        texto: "Que la preinversión culminó físicamente pero el traspaso a expediente técnico está retenido en actos preparatorios (OEC), generando subejecución financiera y riesgo de precios desactualizados.",
      },
      {
        id: "c",
        texto: "Que la obra física ya está terminada y lista para el Formato 09 de cierre en Invierte.pe.",
      },
    ],
    correcta: "b",
    explicacion:
      "Un cociente físico/financiero muy alto en etapas tempranas no significa ahorro: evidencia un cuello de botella administrativo (48 días en cola en Abastecimiento/OEC y 28 días sin coordinador para TDR), con insumos asfálticos desactualizados más de 14 meses.",
    fuente: "Dataset de ejercicio del curso (Matrices 1, 2, 3 y 4 · CUI 9900004)",
  },
  {
    id: "pmo-e4",
    tipo: "completar",
    titulo: "Diagnóstico Lean–Ágil de la cartera (Matrices 5 y 6)",
    enunciado: "Completa el diagnóstico consolidado de los 12 proyectos según la Matriz 6 del Excel base.",
    clase: "DIDACTICO",
    partes: [
      { texto: "En la cartera analizada, la eficiencia de flujo promedio (Cycle Time / Lead Time) es de apenas " },
      {
        hueco: "efic",
        etiqueta: "Eficiencia de flujo actual",
        opciones: ["25,4 % (meta 45,0 %)", "75,0 % (meta 45,0 %)", "92,0 % (meta 45,0 %)"],
        correcta: "25,4 % (meta 45,0 %)",
      },
      { texto: ", mientras que la tasa de bloqueo administrativo alcanza el " },
      {
        hueco: "bloq",
        etiqueta: "Tasa de bloqueo administrativo",
        opciones: ["73,6 % del Lead Time total", "12,0 % del Lead Time total", "30,0 % exacto"],
        correcta: "73,6 % del Lead Time total",
      },
      { texto: ". La sobrecarga crítica de trabajo en proceso (WIP) se concentra en " },
      {
        hueco: "wip",
        etiqueta: "Unidades con mayor saturación WIP",
        opciones: [
          "GRI - Estudios (11) y GRI - Liquidaciones (12)",
          "UF - GRDS (4) y GRDE - Obras (5)",
          "ninguna unidad supera la meta de 5",
        ],
        correcta: "GRI - Estudios (11) y GRI - Liquidaciones (12)",
      },
      { texto: "." },
    ],
    explicacion:
      "De los 761 días de Lead Time acumulado en subprocesos críticos, solo 193 días son tiempo activo de ingeniería/gestión (25,4 %) y 560 días corresponden a bloqueos administrativos (73,6 %), con sobrecarga severa en Estudios y Liquidaciones.",
    fuente: "Dataset de ejercicio del curso (Matrices 5 y 6)",
  },
  {
    id: "pmo-e5",
    tipo: "ordenar",
    titulo: "Métricas BIM especializadas a lo largo del ciclo Invierte.pe",
    enunciado:
      "Ordena los 4 bloques de indicadores BIM-PMO según la secuencia del ciclo de inversión pública Invierte.pe.",
    clase: "NORMATIVO",
    itemsIniciales: [
      {
        id: "liq",
        texto: "Liquidación de Obra — Entrega de modelos As-Built (LOD 500), parámetros COBie/AIR y cierre en Invierte.pe (Formato 09)",
      },
      {
        id: "et",
        texto: "Expedientes Técnicos — Índice de compatibilización 3D, colisiones resueltas antes de licitar y precisión de metrados 5D",
      },
      {
        id: "est",
        texto: "Estudios de Inversión — Cierre de brechas, saneamiento físico-legal GIS-BIM y calidad de preinversión (LOD 200)",
      },
      {
        id: "eje",
        texto: "Ejecución de Obra — Curva S integrada (Valor Ganado vs. avance 4D), PPC semanal Lean y control de adicionales",
      },
    ],
    ordenCorrecto: ["est", "et", "eje", "liq"],
    explicacion:
      "Cada etapa del ciclo Invierte.pe exige métricas BIM acordes a su propósito: preinversión (LOD 200 y saneamiento), expediente técnico (compatibilización 3D y metrados 5D), ejecución (control 4D, EVM y Lean PPC) y liquidación/cierre (As-Built LOD 500, COBie y Formato 09).",
    fuente: "Ciclo de Inversión Invierte.pe · Plan BIM Perú (MEF)",
  },
];
