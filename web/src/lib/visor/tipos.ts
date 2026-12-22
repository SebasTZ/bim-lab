/** Un elemento del modelo dentro de los búferes compartidos de la geometría. */
export interface ElementoVisor {
  guid: string;
  clase: string;
  nombre: string;
  nivel: string | null;
  ambiente: boolean; // IfcSpace: se dibuja translúcido y se puede ocultar
  indices: [inicio: number, fin: number];
  vertices: [inicio: number, fin: number];
  aristas: [inicio: number, fin: number];
  caja: [minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number];
}

/**
 * Geometría de todo el modelo en metros y con Y hacia arriba (convención de WebGL).
 * Las posiciones son relativas a `origen`: un modelo georreferenciado tiene coordenadas
 * de millones de metros, que un Float32 no puede representar con precisión.
 */
export interface Geometria {
  posiciones: Float32Array;
  normales: Float32Array;
  colores: Float32Array; // RGBA propio del modelo
  indices: Uint32Array;
  aristas: Float32Array;
  elementos: ElementoVisor[];
  niveles: string[];
  origen: [number, number, number];
}
