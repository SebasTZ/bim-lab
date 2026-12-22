"""Plan de entregas (MIDP): qué contenedores se esperan y cuáles llegaron.

Responde dos preguntas que ni el nombre ni el contenido del modelo contestan:
  N02  ¿Este archivo estaba previsto en el MIDP, y en el formato acordado?
  Lote ¿Llegaron todos los contenedores del hito?
"""
from __future__ import annotations

import re
from pathlib import Path

from .models import CheckResult, Issue

# "IFC 4 + PDF" -> IFC4, ".IFC 2x3" -> IFC2X3
_ESQUEMA = re.compile(r"ifc\s*(2\s*x\s*3|4\s*x\s*3|4)", re.IGNORECASE)


def _clave(contenedor: str) -> str:
    """Código del contenedor sin extensión y sin distinguir mayúsculas."""
    texto = contenedor.strip()
    return re.sub(r"\.[A-Za-z0-9]{2,4}$", "", texto).upper()


def esquema_previsto(formato: str | None) -> str | None:
    hallado = _ESQUEMA.search(formato or "")
    return "IFC" + re.sub(r"\s", "", hallado.group(1)).upper() if hallado else None


def es_ifc(entregable: dict) -> bool:
    return "ifc" in str(entregable.get("formato", "")).lower()


def hitos_de(entregable: dict) -> list[str]:
    """Un contenedor puede entregarse en un hito (`hito`) o en varios (`hitos`)."""
    return list(entregable.get("hitos") or filter(None, [entregable.get("hito")]))


def buscar(midp: dict, archivo: str) -> dict | None:
    clave = _clave(archivo)
    return next((e for e in midp.get("entregable", []) if _clave(e["contenedor"]) == clave), None)


def check_previsto(path: Path, midp: dict, esquema: str | None) -> CheckResult:
    """N02: el contenedor figura en el MIDP y el esquema IFC es el acordado."""
    issues: list[Issue] = []
    entregable = buscar(midp, path.stem)
    if entregable is None:
        issues.append(
            Issue(f"'{path.stem}' no figura en el MIDP", requirement="contenedor previsto en el MIDP")
        )
    else:
        previsto = esquema_previsto(entregable.get("formato"))
        if previsto and esquema and esquema.upper() != previsto:
            issues.append(
                Issue(f"El MIDP pide {previsto} y el archivo es {esquema}", requirement="esquema IFC del MIDP")
            )
    return CheckResult(
        code="N02",
        name="Contenedor previsto en el MIDP",
        passed=not issues,
        source="contenedor",
        issues=issues,
        fix="Use el código y el formato que el MIDP asigna a este entregable, o actualice el MIDP antes de entregar.",
    )


def cobertura(midp: dict, archivos: list[str], hito: str | None = None) -> dict:
    """Compara lo recibido con lo programado. Solo se exigen los contenedores IFC.

    El validador no abre PDF ni Excel: esos entregables se listan aparte para revisión manual.
    """
    programados = [e for e in midp.get("entregable", []) if not hito or hito in hitos_de(e)]
    recibidos = {_clave(a): a for a in archivos}
    modelos = [e for e in programados if es_ifc(e)]
    return {
        "hito": hito,
        "programados": len(modelos),
        "recibidos": [e for e in modelos if _clave(e["contenedor"]) in recibidos],
        "faltantes": [e for e in modelos if _clave(e["contenedor"]) not in recibidos],
        "fuera_del_hito": [
            archivo for clave, archivo in recibidos.items()
            if clave not in {_clave(e["contenedor"]) for e in programados}
        ],
        "revision_manual": [e for e in programados if not es_ifc(e)],
    }
