// Convierte un IFC en triángulos con web-ifc (That Open Company, MPL-2.0), fuera del hilo principal.
// IfcOpenShell también puede, pero compilado a WebAssembly tarda unas 20 veces más.
import * as WebIFC from "web-ifc";
import rutaWasm from "web-ifc/web-ifc.wasm?url";
import type { ElementoVisor, Geometria } from "./tipos";

const MAX_TRIANGULOS_CON_ARISTAS = 600_000;
const COS_ARISTA = Math.cos((30 * Math.PI) / 180);

/** Vector que crece sin copiar en cada push: un modelo puede traer millones de vértices. */
class Acumulador<T extends Float32Array | Uint32Array> {
  largo = 0;
  constructor(private datos: T) {}
  reservar(n: number) {
    if (this.largo + n <= this.datos.length) return;
    const nuevo = new (this.datos.constructor as any)(Math.max(this.datos.length * 2, this.largo + n));
    nuevo.set(this.datos.subarray(0, this.largo));
    this.datos = nuevo;
  }
  agregar(...valores: number[]) {
    this.reservar(valores.length);
    for (const v of valores) this.datos[this.largo++] = v;
  }
  cerrar(): T {
    return this.datos.slice(0, this.largo) as T;
  }
  ver(inicio: number, fin: number): T {
    return this.datos.subarray(inicio, fin) as T;
  }
}

/** Aristas vivas: las de un solo triángulo o entre caras que forman más de 30 grados. */
function aristasDe(pos: Float32Array, idx: Uint32Array, base: number, salida: Acumulador<Float32Array>) {
  const clave = (i: number) => {
    const j = (i - base) * 3;
    return `${Math.round(pos[j] * 1e3)},${Math.round(pos[j + 1] * 1e3)},${Math.round(pos[j + 2] * 1e3)}`;
  };
  const vistas = new Map<string, { a: number; b: number; n: number[] } | null>();
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    const p = v.map((i) => (i - base) * 3);
    const u = [0, 1, 2].map((k) => pos[p[1] + k] - pos[p[0] + k]);
    const w = [0, 1, 2].map((k) => pos[p[2] + k] - pos[p[0] + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const largo = Math.hypot(...n);
    if (largo < 1e-12) continue;
    n.forEach((_, k) => (n[k] /= largo));
    const k = v.map(clave);
    for (let e = 0; e < 3; e++) {
      const s = (e + 1) % 3;
      if (k[e] === k[s]) continue;
      const id = k[e] < k[s] ? `${k[e]}|${k[s]}` : `${k[s]}|${k[e]}`;
      const previa = vistas.get(id);
      if (previa === undefined) vistas.set(id, { a: p[e], b: p[s], n });
      else if (previa) {
        // La comparten dos caras: solo se dibuja si hay un quiebre
        if (previa.n[0] * n[0] + previa.n[1] * n[1] + previa.n[2] * n[2] > COS_ARISTA) vistas.set(id, null);
      }
    }
  }
  for (const a of vistas.values()) {
    if (a) salida.agregar(pos[a.a], pos[a.a + 1], pos[a.a + 2], pos[a.b], pos[a.b + 1], pos[a.b + 2]);
  }
}

/** Nivel de cada elemento, por contención directa o a través del ambiente, conjunto o vano que lo aloja. */
function lectorDeNiveles(api: WebIFC.IfcAPI, modelo: number) {
  const padre = new Map<number, number>();
  const relacionar = (tipo: number, hijos: string, contenedor: string) => {
    const ids = api.GetLineIDsWithType(modelo, tipo);
    for (let i = 0; i < ids.size(); i++) {
      const rel = api.GetLine(modelo, ids.get(i));
      for (const h of [rel[hijos]].flat()) if (h && rel[contenedor]) padre.set(h.value, rel[contenedor].value);
    }
  };
  relacionar(WebIFC.IFCRELAGGREGATES, "RelatedObjects", "RelatingObject");
  relacionar(WebIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE, "RelatedElements", "RelatingStructure");

  const niveles = new Map<number, { nombre: string; altura: number }>();
  const ids = api.GetLineIDsWithType(modelo, WebIFC.IFCBUILDINGSTOREY);
  for (let i = 0; i < ids.size(); i++) {
    const n = api.GetLine(modelo, ids.get(i));
    niveles.set(ids.get(i), { nombre: n.Name?.value || n.LongName?.value || "Nivel sin nombre", altura: n.Elevation?.value ?? 0 });
  }
  return {
    de(id: number): string | null {
      let actual: number | undefined = id;
      for (let i = 0; i < 12 && actual !== undefined; i++) {
        actual = padre.get(actual);
        if (actual !== undefined && niveles.has(actual)) return niveles.get(actual)!.nombre;
      }
      return null;
    },
    lista: [...new Set([...niveles.values()].sort((a, b) => a.altura - b.altura).map((n) => n.nombre))],
  };
}

function extraer(api: WebIFC.IfcAPI, datos: Uint8Array): Geometria {
  const modelo = api.OpenModel(datos, { COORDINATE_TO_ORIGIN: false });
  if (modelo < 0) throw new Error("web-ifc no pudo leer el modelo");

  const pos = new Acumulador(new Float32Array(1 << 18));
  const nor = new Acumulador(new Float32Array(1 << 18));
  const col = new Acumulador(new Float32Array(1 << 18));
  const ind = new Acumulador(new Uint32Array(1 << 17));
  const elementos: ElementoVisor[] = [];
  const niveles = lectorDeNiveles(api, modelo);
  let origen: [number, number, number] | null = null;

  const recibir = (ambiente: boolean) => (malla: WebIFC.FlatMesh) => {
    const linea = api.GetLine(modelo, malla.expressID);
    const caja: ElementoVisor["caja"] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const vInicio = pos.largo / 3;
    const iInicio = ind.largo;

    for (let g = 0; g < malla.geometries.size(); g++) {
      const parte = malla.geometries.get(g);
      const geo = api.GetGeometry(modelo, parte.geometryExpressID);
      const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize()); // x y z nx ny nz
      const idx = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize());
      const m = parte.flatTransformation; // 4×4 por columnas
      const { x: r, y: ve, z: a, w: alfa } = parte.color;
      const base = pos.largo / 3;
      pos.reservar(v.length / 2);
      nor.reservar(v.length / 2);
      col.reservar((v.length / 6) * 4);
      for (let i = 0; i < v.length; i += 6) {
        const [x, y, z, nx, ny, nz] = [v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5]];
        const X = m[0] * x + m[4] * y + m[8] * z + m[12];
        const Y = m[1] * x + m[5] * y + m[9] * z + m[13];
        const Z = m[2] * x + m[6] * y + m[10] * z + m[14];
        origen ??= [X, Y, Z];
        const p = [X - origen[0], Y - origen[1], Z - origen[2]];
        for (let k = 0; k < 3; k++) {
          caja[k] = Math.min(caja[k], p[k]);
          caja[k + 3] = Math.max(caja[k + 3], p[k]);
        }
        const N = [m[0] * nx + m[4] * ny + m[8] * nz, m[1] * nx + m[5] * ny + m[9] * nz, m[2] * nx + m[6] * ny + m[10] * nz];
        const largo = Math.hypot(...N) || 1;
        pos.agregar(...p);
        nor.agregar(N[0] / largo, N[1] / largo, N[2] / largo);
        col.agregar(r, ve, a, alfa);
      }
      ind.reservar(idx.length);
      for (const i of idx) ind.agregar(i + base);
      geo.delete();
    }
    if (ind.largo === iInicio) return; // Elemento sin cuerpo (por ejemplo, un muro cortina: lo dibujan sus partes)
    elementos.push({
      guid: linea.GlobalId.value,
      clase: api.GetNameFromTypeCode(api.GetLineType(modelo, malla.expressID)),
      nombre: linea.Name?.value ?? "",
      nivel: niveles.de(malla.expressID),
      ambiente,
      vertices: [vInicio, pos.largo / 3],
      indices: [iInicio, ind.largo],
      aristas: [0, 0],
      caja,
    });
  };

  // StreamAllMeshes omite ambientes y vanos: los ambientes se piden aparte
  api.StreamAllMeshes(modelo, recibir(false));
  api.StreamAllMeshesWithTypes(modelo, [WebIFC.IFCSPACE], recibir(true));
  api.CloseModel(modelo);

  const posiciones = pos.cerrar();
  const indices = ind.cerrar();
  const ari = new Acumulador(new Float32Array(1 << 16));
  if (indices.length / 3 <= MAX_TRIANGULOS_CON_ARISTAS) {
    for (const e of elementos) {
      const inicio = ari.largo / 3;
      aristasDe(posiciones.subarray(e.vertices[0] * 3, e.vertices[1] * 3), indices.subarray(...e.indices), e.vertices[0], ari);
      e.aristas = [inicio, ari.largo / 3];
    }
  }
  return {
    posiciones,
    normales: nor.cerrar(),
    colores: col.cerrar(),
    indices,
    aristas: ari.cerrar(),
    elementos,
    niveles: niveles.lista,
    origen: origen ?? [0, 0, 0],
  };
}

let listo: Promise<WebIFC.IfcAPI> | null = null;

self.onmessage = async ({ data }: MessageEvent<{ id: number; datos: Uint8Array }>) => {
  try {
    listo ??= (async () => {
      const api = new WebIFC.IfcAPI();
      await api.Init(() => rutaWasm, true);
      return api;
    })();
    const g = extraer(await listo, data.datos);
    (self as unknown as Worker).postMessage({ id: data.id, geometria: g }, [
      g.posiciones.buffer, g.normales.buffer, g.colores.buffer, g.indices.buffer, g.aristas.buffer,
    ]);
  } catch (e) {
    self.postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) });
  }
};
