export interface PaqueteEdt {
  cod: string;
  componente: string;
  nombre: string;
  disciplina: string;
  responsable: string;
  hito: string;
  duracionDias: number;
  formato: string;
  contenedor: string;
  loin: string;
}

export const COMPONENTES_EDT: Record<string, string> = {
  "1.1": "Gestión del proyecto y de la información BIM",
  "1.2": "Estudios básicos",
  "1.3": "Arquitectura",
  "1.4": "Estructuras",
  "1.5": "Instalaciones sanitarias",
  "1.6": "Instalaciones eléctricas y comunicaciones",
  "1.7": "Instalaciones mecánicas",
  "1.8": "Equipamiento y mobiliario",
  "1.9": "Coordinación BIM y compatibilización",
  "1.10": "Metrados y presupuesto",
  "1.11": "Cronograma, especificaciones y estudio ambiental",
};

export const DISCIPLINAS_CSTM = [
  { cod: "A", nombre: "Arquitectura" },
  { cod: "S", nombre: "Estructuras" },
  { cod: "P", nombre: "Instalaciones sanitarias" },
  { cod: "E", nombre: "Instalaciones eléctricas" },
  { cod: "M", nombre: "Instalaciones mecánicas" },
  { cod: "Y", nombre: "Equipamiento y mobiliario" },
  { cod: "G", nombre: "Geotecnia y topografía" },
  { cod: "Q", nombre: "Costos y metrados" },
  { cod: "Z", nombre: "Gestión / Federado / General" },
] as const;

export const NAMING_CSTM = {
  separator: "-",
  fields: ["proyecto", "originador", "volumen", "nivel", "tipo", "rol", "numero"],
  rules: {
    proyecto: "CSTM",
    originador: "CONS|ENT|SUP",
    volumen: "ZZ|B01|B02",
    nivel: "ZZ|00|01|RF",
    tipo: "M3|DR|RP|SH|SP",
    rol: "A|S|P|E|M|Y|Q|G|Z",
    numero: "[0-9]{4}",
  },
};

/** 29 paquetes de trabajo de la EDT del caso ficticio Centro de Salud I-4 Tingo María (CUI 2550234 ficticio). */
export const PAQUETES_EDT_CSTM: PaqueteEdt[] = [
  { cod: "1.1.1", componente: "1.1", nombre: "Acta de constitución y plan de trabajo", disciplina: "Z", responsable: "Director del proyecto", hito: "H-01", duracionDias: 5, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0003", loin: "Documental" },
  { cod: "1.1.2", componente: "1.1", nombre: "BEP contractual, matriz de responsabilidades y MIDP", disciplina: "Z", responsable: "Gestor BIM", hito: "H-01", duracionDias: 10, formato: "PDF + XLSX", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0004", loin: "Documental" },
  { cod: "1.1.3", componente: "1.1", nombre: "Configuración del EDC y prueba de interoperabilidad", disciplina: "Z", responsable: "Gestor BIM", hito: "H-01", duracionDias: 5, formato: "PDF + IFC", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0005", loin: "Piloto IFC/IDS" },
  { cod: "1.1.4", componente: "1.1", nombre: "Informes de avance y control de cambios", disciplina: "Z", responsable: "Director del proyecto", hito: "H-07", duracionDias: 140, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0006", loin: "Seguimiento" },
  { cod: "1.1.5", componente: "1.1", nombre: "Cierre y archivo de la información", disciplina: "Z", responsable: "Gestor BIM", hito: "H-08", duracionDias: 11, formato: "PDF + ZIP/EDC", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0007", loin: "Archivo PIM" },

  { cod: "1.2.1", componente: "1.2", nombre: "Levantamiento topográfico", disciplina: "G", responsable: "Topógrafo", hito: "H-02", duracionDias: 10, formato: "PDF + LandXML", contenedor: "CSTM-CONS-ZZ-ZZ-RP-G-0001", loin: "Curvas c/0.50 m" },
  { cod: "1.2.2", componente: "1.2", nombre: "Estudio de mecánica de suelos", disciplina: "G", responsable: "Ing. geotécnico", hito: "H-02", duracionDias: 20, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-G-0002", loin: "6 calicatas INACAL" },
  { cod: "1.2.3", componente: "1.2", nombre: "Modelo de condiciones existentes", disciplina: "G", responsable: "Coordinador BIM", hito: "H-02", duracionDias: 5, formato: "IFC 4", contenedor: "CSTM-CONS-ZZ-ZZ-M3-G-0001", loin: "Base georreferenciada" },

  { cod: "1.3.1", componente: "1.3", nombre: "Anteproyecto y validación con usuarios", disciplina: "A", responsable: "Arquitecto proyectista", hito: "H-03", duracionDias: 25, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-A-0001", loin: "Ambientes UPSS y áreas" },
  { cod: "1.3.2", componente: "1.3", nombre: "Proyecto arquitectónico definitivo", disciplina: "A", responsable: "Arquitecto proyectista", hito: "H-04", duracionDias: 40, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-A-0002", loin: "Acabados y carpintería" },
  { cod: "1.3.3", componente: "1.3", nombre: "Señalética, seguridad y evacuación", disciplina: "A", responsable: "Arquitecto proyectista", hito: "H-04", duracionDias: 15, formato: "PDF", contenedor: "CSTM-CONS-B01-ZZ-DR-A-0002", loin: "RNE A.130" },

  { cod: "1.4.1", componente: "1.4", nombre: "Análisis y diseño sismorresistente", disciplina: "S", responsable: "Ing. estructural", hito: "H-04", duracionDias: 30, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-S-0001", loin: "Memoria E.030" },
  { cod: "1.4.2", componente: "1.4", nombre: "Modelo estructural y planos", disciplina: "S", responsable: "Ing. estructural", hito: "H-04", duracionDias: 20, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-S-0001", loin: "Secciones y refuerzo" },

  { cod: "1.5.1", componente: "1.5", nombre: "Agua, desagüe y drenaje pluvial", disciplina: "P", responsable: "Ing. sanitario", hito: "H-04", duracionDias: 25, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-P-0001", loin: "Diámetros y pendientes" },
  { cod: "1.5.2", componente: "1.5", nombre: "Sistema contra incendios", disciplina: "P", responsable: "Ing. sanitario", hito: "H-04", duracionDias: 15, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-P-0002", loin: "Red y gabinetes" },

  { cod: "1.6.1", componente: "1.6", nombre: "Máxima demanda, tableros y grupo electrógeno", disciplina: "E", responsable: "Ing. electricista", hito: "H-04", duracionDias: 25, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-E-0001", loin: "Circuitos y cargas" },
  { cod: "1.6.2", componente: "1.6", nombre: "Comunicaciones y cableado estructurado", disciplina: "E", responsable: "Ing. electricista", hito: "H-04", duracionDias: 15, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-E-0002", loin: "Puntos y llamada enfermera" },

  { cod: "1.7.1", componente: "1.7", nombre: "Gases medicinales", disciplina: "M", responsable: "Ing. mecánico", hito: "H-04", duracionDias: 25, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-M-0001", loin: "Oxígeno y vacío" },
  { cod: "1.7.2", componente: "1.7", nombre: "Climatización y ventilación", disciplina: "M", responsable: "Ing. mecánico", hito: "H-04", duracionDias: 20, formato: "IFC 4 + PDF", contenedor: "CSTM-CONS-B01-ZZ-M3-M-0002", loin: "Ductos y caudales" },

  { cod: "1.8.1", componente: "1.8", nombre: "Equipamiento médico", disciplina: "Y", responsable: "Esp. en equipamiento", hito: "H-04", duracionDias: 20, formato: "IFC 4 + XLSX", contenedor: "CSTM-CONS-B01-ZZ-M3-Y-0001", loin: "Código y acometidas" },
  { cod: "1.8.2", componente: "1.8", nombre: "Mobiliario clínico y administrativo", disciplina: "Y", responsable: "Esp. en equipamiento", hito: "H-04", duracionDias: 10, formato: "XLSX + PDF", contenedor: "CSTM-CONS-B01-ZZ-SH-Y-0001", loin: "Listado por ambiente" },

  { cod: "1.9.1", componente: "1.9", nombre: "Modelo federado multidisciplinario", disciplina: "Z", responsable: "Coordinador BIM", hito: "H-05", duracionDias: 10, formato: "IFC 4", contenedor: "CSTM-CONS-ZZ-ZZ-M3-Z-0001", loin: "Federación integral" },
  { cod: "1.9.2", componente: "1.9", nombre: "Detección y resolución de interferencias", disciplina: "Z", responsable: "Coordinador BIM", hito: "H-05", duracionDias: 20, formato: "BCF + PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0001", loin: "0 críticas abiertas" },
  { cod: "1.9.3", componente: "1.9", nombre: "Compatibilización final", disciplina: "Z", responsable: "Gestor BIM", hito: "H-05", duracionDias: 10, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0008", loin: "Acta de compatibilización" },

  { cod: "1.10.1", componente: "1.10", nombre: "Metrados desde el modelo", disciplina: "Q", responsable: "Ing. de costos", hito: "H-06", duracionDias: 8, formato: "XLSX + PDF", contenedor: "CSTM-CONS-ZZ-ZZ-SH-Q-0001", loin: "Trazable a IFC" },
  { cod: "1.10.2", componente: "1.10", nombre: "Presupuesto, APU y fórmula polinómica", disciplina: "Q", responsable: "Ing. de costos", hito: "H-06", duracionDias: 10, formato: "XLSX + PDF", contenedor: "CSTM-CONS-ZZ-ZZ-SH-Q-0002", loin: "Partidas y APU" },

  { cod: "1.11.1", componente: "1.11", nombre: "Cronograma de obra", disciplina: "Z", responsable: "Director del proyecto", hito: "H-06", duracionDias: 5, formato: "PDF + MPP", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0002", loin: "Ruta crítica" },
  { cod: "1.11.2", componente: "1.11", nombre: "Especificaciones técnicas", disciplina: "Z", responsable: "Especialistas", hito: "H-06", duracionDias: 10, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-SP-Z-0001", loin: "Por especialidad" },
  { cod: "1.11.3", componente: "1.11", nombre: "Estudio ambiental, EVAR y factibilidades", disciplina: "Z", responsable: "Esp. ambiental", hito: "H-06", duracionDias: 45, formato: "PDF", contenedor: "CSTM-CONS-ZZ-ZZ-RP-Z-0009", loin: "Certificación y factib." },
];
