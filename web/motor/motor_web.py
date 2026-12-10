"""Puente entre la web y el paquete `validator`.

Corre dentro de Pyodide, en el navegador del usuario. No reimplementa nada:
llama al mismo código Python que usa la CLI (`validator.audit.audit_file`,
`validator.ids_builder.generar_ids_desde_toml` y `validator.naming.check_filename`).
"""
from __future__ import annotations

import json
import tomllib
from dataclasses import asdict
from datetime import datetime
from importlib.metadata import version
from pathlib import Path

import ifcopenshell
import ifctester

from validator.audit import audit_file
from validator.ids_builder import generar_ids_desde_toml
from validator.naming import check_filename

BASE = Path("/lab")


def _config() -> dict:
    return tomllib.loads((BASE / "lab.toml").read_text(encoding="utf-8"))


def info() -> str:
    cfg = _config()
    return json.dumps(
        {
            # La compilación WASM reporta 0.0.0 en ifcopenshell.version; se toma de la rueda instalada
            "ifcopenshell": version("ifcopenshell") if ifcopenshell.version == "0.0.0" else ifcopenshell.version,
            "ifctester": ifctester.__version__,
            "ids_default": cfg["ids"]["default"],
            "ids": sorted(str(p.relative_to(BASE)) for p in (BASE / "ids").glob("*.ids")),
            "naming": cfg["naming"],
            "muestras": sorted(str(p.relative_to(BASE)) for p in (BASE / "samples").glob("*.ifc")),
        },
        ensure_ascii=False,
    )


def auditar(rutas: list[str], ids: str | None = None) -> str:
    cfg = _config()
    ids_path = Path(ids) if ids else BASE / cfg["ids"]["default"]
    reports = [audit_file(Path(r), ids_path, cfg["naming"]) for r in rutas]
    return json.dumps(
        {
            "generated_at": datetime.now().isoformat(timespec="seconds"),
            "ids": ids_path.name,
            "reports": [r.to_dict() for r in reports],
        },
        ensure_ascii=False,
    )


def generar_ids(toml_texto: str) -> str:
    resultado = generar_ids_desde_toml(toml_texto, validar_xsd=True)
    return json.dumps(resultado, ensure_ascii=False)


def verificar_nombre(nombre_archivo: str, naming_json: str | None = None) -> str:
    cfg = json.loads(naming_json) if naming_json else _config()["naming"]
    res = check_filename(Path(nombre_archivo), cfg)
    return json.dumps(asdict(res), ensure_ascii=False)
