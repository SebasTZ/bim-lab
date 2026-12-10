"""Puente entre la web y el validador.

Corre dentro de Pyodide, en el navegador del usuario. No reimplementa nada:
llama al mismo `validator.audit.audit_file` que usa la CLI, con el mismo lab.toml
y los mismos .ids del repositorio.
"""
from __future__ import annotations

import json
import tomllib
from importlib.metadata import version
from datetime import datetime
from pathlib import Path

import ifcopenshell
import ifctester

from validator.audit import audit_file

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
