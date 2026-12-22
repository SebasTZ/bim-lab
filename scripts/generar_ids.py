"""Genera un archivo IDS a partir de una matriz de requisitos (TOML).

La matriz es la fuente maestra; el .ids es un derivado reproducible.
La lógica vive en `validator.ids_builder` para compartirse con la web (Pyodide).

Uso:
    python scripts/generar_ids.py requisitos/LAB01-requisitos.toml
    python scripts/generar_ids.py requisitos/LAB01-requisitos.toml --check

--check no escribe nada: falla (código 1) si el .ids versionado no coincide
con lo que produciría la matriz. Sirve para detectar ediciones manuales del
derivado o una matriz modificada sin regenerar.

Códigos de salida: 0 = correcto, 1 = desactualizado, 2 = error en la matriz.
"""
from __future__ import annotations

import argparse
import sys
import tomllib
from collections import Counter
from pathlib import Path

# Permite ejecutar `python scripts/generar_ids.py` desde la raíz del repo
RAIZ = Path(__file__).resolve().parent.parent
if str(RAIZ) not in sys.path:
    sys.path.insert(0, str(RAIZ))

from ifctester import ids

from validator.ids_builder import MatrizInvalida, capa_de, construir_ids, esta_al_dia, validar_matriz


def main() -> int:
    parser = argparse.ArgumentParser(description="Genera un IDS desde una matriz de requisitos")
    parser.add_argument("matriz", help="Archivo .toml de requisitos")
    parser.add_argument("--check", action="store_true", help="Solo comprobar que el .ids está al día")
    args = parser.parse_args()

    ruta = Path(args.matriz)
    try:
        matriz = tomllib.loads(ruta.read_text(encoding="utf-8"))
        validar_matriz(matriz)
    except FileNotFoundError:
        print(f"Error: no existe la matriz '{ruta}'", file=sys.stderr)
        return 2
    except tomllib.TOMLDecodeError as exc:
        print(f"Error de sintaxis TOML en '{ruta}': {exc}", file=sys.stderr)
        return 2
    except MatrizInvalida as exc:
        print(f"La matriz '{ruta}' tiene errores:\n{exc}", file=sys.stderr)
        return 2

    salida = Path(matriz["meta"]["salida"])
    if args.check:
        if esta_al_dia(salida, matriz):
            print(f"OK: '{salida}' está al día con '{ruta.name}'")
            return 0
        print(f"DESACTUALIZADO: '{salida}' no coincide con '{ruta.name}'. Regenera con:")
        print(f"  python scripts/generar_ids.py {args.matriz}")
        return 1

    salida.parent.mkdir(parents=True, exist_ok=True)
    salida.write_text(construir_ids(matriz).to_string(), encoding="utf-8")
    # Valida el resultado contra el XSD oficial de IDS 1.0
    ids.open(str(salida), validate=True)
    capas = Counter(capa_de(r) for r in matriz["requisito"])
    print(f"Generado: {salida}  ({capas['ids']} reglas, válido contra IDS 1.0)")
    if capas["coherencia"] or capas["manual"]:
        print(f"  Fuera del .ids: {capas['coherencia']} de coherencia (capa 3) y {capas['manual']} de revisión manual")
    return 0


if __name__ == "__main__":
    sys.exit(main())
