"""Descarga y verifica los archivos externos registrados: modelos IFC y esquemas de BCF.

Uso:
    python scripts/descargar_modelos.py              (descarga los que falten y verifica todos)
    python scripts/descargar_modelos.py --verificar  (solo verifica, no descarga)

Lee referencias/modelos-externos.toml. Cada archivo se acepta solo si su SHA-256
coincide con el registrado. Quedan en externos/, que Git ignora.

Códigos de salida: 0 = todo íntegro, 1 = faltan archivos o algún hash no coincide.
"""
from __future__ import annotations

import argparse
import hashlib
import sys
import tomllib
import urllib.request
from pathlib import Path

REGISTRO = Path("referencias/modelos-externos.toml")
DESTINO = Path("externos")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for bloque in iter(lambda: f.read(1 << 20), b""):
            h.update(bloque)
    return h.hexdigest()


def descargar(url: str, destino: Path) -> None:
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporal = destino.with_suffix(destino.suffix + ".parcial")
    peticion = urllib.request.Request(url, headers={"User-Agent": "bim-lab/0.3"})
    with urllib.request.urlopen(peticion, timeout=60) as resp, temporal.open("wb") as out:
        while bloque := resp.read(1 << 20):
            out.write(bloque)
    temporal.replace(destino)


def main() -> int:
    parser = argparse.ArgumentParser(description="Descarga y verifica los archivos externos registrados")
    parser.add_argument("--verificar", action="store_true", help="Solo verificar, sin descargar")
    args = parser.parse_args()

    registro = tomllib.loads(REGISTRO.read_text(encoding="utf-8"))
    archivos = registro["modelo"] + registro["esquema"]
    problemas = 0

    for m in archivos:
        ruta = DESTINO / m["archivo"]
        etiqueta = f"{m['id']}  {m['archivo']}"

        if not ruta.exists():
            if args.verificar:
                print(f"[FALTA]  {etiqueta}")
                problemas += 1
                continue
            tamano = f"  ({m['bytes'] / 1e6:.1f} MB)" if "bytes" in m else ""
            print(f"[BAJANDO] {etiqueta}{tamano}")
            try:
                descargar(m["url"], ruta)
            except Exception as exc:
                print(f"[ERROR]  {etiqueta}: no se pudo descargar ({exc})")
                problemas += 1
                continue

        if sha256(ruta) == m["sha256"]:
            ficha = [m[c] for c in ("software", "esquema", "licencia") if c in m]
            print(f"[OK]     {' · '.join([etiqueta, *ficha])}")
        else:
            print(f"[HASH]   {etiqueta}: el contenido no coincide con el registrado. No lo uses.")
            problemas += 1

    print()
    if problemas:
        print(f"{problemas} problema(s). Revisa los mensajes anteriores.")
        return 1
    print(f"{len(archivos)} archivo(s) íntegros en {DESTINO}/")
    print("Los modelos se usan con licencia CC BY 4.0: cita la atribución de cada uno (ver el registro).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
