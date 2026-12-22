"""Convierte los formatos oficiales del Plan BIM Perú (Excel del MEF) en datos del validador.

Uso:
    python scripts/importar_mef.py midp Formato-08.xlsx --salida requisitos/MI-midp.toml
    python scripts/importar_mef.py eir  Formato-04.xlsx --salida requisitos/MI-requisitos.toml
    python scripts/importar_mef.py pir  Formato-03.xlsx --salida requisitos/MI-requisitos.toml

    midp  Formato N° 08 (MIDP) o N° 09 (TIDP). Queda listo para la regla N02 y la opción --hito.
    eir   Formato N° 04. Genera un BORRADOR: cada requisito entra como revisión manual hasta que
    pir   Formato N° 03. alguien defina la clase IFC y la propiedad que lo verifican.

Las plantillas se descargan de https://mef.gob.pe/planbimperu/recursosbim.html

Códigos de salida: 0 = correcto, 1 = importado con avisos, 2 = no se reconoció el formato.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from validator.mef import FormatoNoReconocido, a_toml, leer_matriz, leer_midp

CABECERA_MATRIZ = """Borrador importado de {archivo}. Revíselo antes de usarlo:
  1. Redacte cada necesidad como pregunta y anote qué decide la entidad con la respuesta.
  2. Donde el modelo pueda responderla, quite capa = "manual" y agregue aplica_a y [[requisito.exige]].
  3. Lo que quede como manual aparecerá en cada informe como pendiente de revisión humana."""


def main() -> int:
    parser = argparse.ArgumentParser(description="Importa los formatos oficiales del Plan BIM Perú")
    parser.add_argument("formato", choices=("midp", "eir", "pir"))
    parser.add_argument("excel", help="Formato oficial lleno (.xlsx)")
    parser.add_argument("--salida", help="Archivo TOML a escribir. Sin esta opción, se muestra en pantalla")
    args = parser.parse_args()

    ruta = Path(args.excel)
    if not ruta.exists():
        print(f"Error: no existe '{ruta}'", file=sys.stderr)
        return 2
    try:
        if args.formato == "midp":
            datos = leer_midp(ruta)
            texto = a_toml(datos, f"MIDP importado de {ruta.name}")
            resumen = f"{len(datos['entregable'])} entregable(s)"
        else:
            datos = leer_matriz(ruta)
            texto = a_toml(datos, CABECERA_MATRIZ.format(archivo=ruta.name))
            resumen = f"{len(datos['requisito'])} requisito(s), todos como revisión manual"
    except FormatoNoReconocido as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    avisos = datos.get("avisos", [])
    for aviso in avisos:
        print(f"Aviso: {aviso}", file=sys.stderr)
    if args.salida:
        salida = Path(args.salida)
        salida.parent.mkdir(parents=True, exist_ok=True)
        salida.write_text(texto, encoding="utf-8")
        print(f"Importado: {salida}  ({resumen})")
    else:
        print(texto)
    return 1 if avisos else 0


if __name__ == "__main__":
    sys.exit(main())
