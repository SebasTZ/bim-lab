"""Capa 1 — Reglas del contenedor: nomenclatura del archivo según ISO 19650.

IDS no puede evaluar el nombre del archivo, así que esta validación vive aquí.
Las reglas no están en el código: se leen de la configuración del proyecto
(lab.toml, proyectos/*.toml) para poder versionarlas.
"""
from __future__ import annotations

import re
from pathlib import Path

from .models import CheckResult, Issue


def check_filename(path: Path, cfg: dict) -> CheckResult:
    sep: str = cfg.get("separator", "-")
    fields: list[str] = cfg["fields"]
    rules: dict[str, str] = cfg.get("rules", {})
    issues: list[Issue] = []

    if path.suffix.lower() != ".ifc":
        issues.append(
            Issue(f"Extensión '{path.suffix}' no permitida (se espera .ifc)", requirement="extensión .ifc")
        )

    parts = path.stem.split(sep)
    if len(parts) != len(fields):
        issues.append(
            Issue(
                f"Se esperaban {len(fields)} campos ({sep.join(fields)}), "
                f"se encontraron {len(parts)} en '{path.stem}'",
                requirement="número de campos",
            )
        )
    else:
        for field_name, value in zip(fields, parts):
            pattern = rules.get(field_name)
            if pattern and not re.fullmatch(pattern, value):
                issues.append(
                    Issue(
                        f"Campo '{field_name}' = '{value}' no cumple /{pattern}/",
                        requirement=f"campo {field_name}",
                    )
                )

    return CheckResult(
        code="N01",
        name="Nomenclatura ISO 19650 del archivo",
        passed=not issues,
        source="contenedor",
        issues=issues,
        fix=f"Renombre el archivo con el convenio del proyecto: {sep.join(fields)}.ifc",
    )
