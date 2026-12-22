// Vistas 3D para el BCF: una imagen y una cámara por cada regla incumplida.
import type { Reporte } from "../tipos";
import { Escena, type VistaBcf } from "./escena";
import { cargarGeometria } from "./geometria";

export async function capturarObservaciones(reporte: Reporte, datos: Uint8Array): Promise<Record<string, VistaBcf>> {
  const geometria = await cargarGeometria(reporte.sha256, datos);
  const conCuerpo = new Set(geometria.elementos.map((e) => e.guid));
  const lienzo = document.createElement("canvas");
  const escena = new Escena(lienzo, geometria);
  const vistas: Record<string, VistaBcf> = {};
  try {
    escena.ajustar(960, 540, 1);
    for (const regla of reporte.checks) {
      if (regla.passed) continue;
      const guids = regla.issues.flatMap((i) => (i.guid && conCuerpo.has(i.guid) ? [i.guid] : []));
      if (guids.length) vistas[`${reporte.file}|${regla.code}`] = escena.vistaBcf(guids);
    }
  } finally {
    escena.cerrar();
  }
  return vistas;
}
