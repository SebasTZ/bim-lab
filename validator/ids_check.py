"""Capa 2 — Reglas de contenido: ejecuta un IDS con ifctester y normaliza el resultado."""
from __future__ import annotations

import re
from pathlib import Path

import ifcopenshell
from ifctester import ids

from .mensajes import exigencia, motivo
from .modelo import observacion
from .models import CheckResult, Issue

# ifctester 0.9 no lee el atributo `identifier` del IDS, así que el código
# de la regla se toma del inicio del nombre: "R04 - Propiedades ..." -> R04
_CODE_IN_NAME = re.compile(r"^\s*([A-Za-z]+\d+)\s*-\s*(.+)$")


def _tramo(description: str | None, inicio: str) -> str | None:
    """Extrae de la descripción un tramo de los que escribe generar_ids.py ('Responde a ...', 'Fuente: ...')."""
    return next((p for p in (description or "").split(" | ") if p.startswith(inicio)), None)


def _cardinalidad(spec: ids.Specification, aplicables: int) -> Issue | None:
    """IDS 1.0 define tres casos: obligatoria (1..n), opcional (0..n) y prohibida (0..0)."""
    minimo = int(spec.minOccurs or 0)
    if aplicables < minimo:
        return Issue(
            f"El modelo no trae ningún elemento de los que esta regla exige (se requiere al menos {minimo})",
            requirement="presencia obligatoria",
        )
    if spec.maxOccurs != "unbounded" and aplicables > int(spec.maxOccurs):
        return Issue(
            f"Se permiten como máximo {spec.maxOccurs} elemento(s); se encontraron {aplicables}",
            requirement="cantidad máxima",
        )
    return None


def check_ids(model: ifcopenshell.file, ids_path: Path) -> list[CheckResult]:
    spec_set = ids.open(str(ids_path), validate=True)
    spec_set.validate(model)
    esquema = model.schema_identifier

    results: list[CheckResult] = []
    for index, spec in enumerate(spec_set.specifications, start=1):
        match = _CODE_IN_NAME.match(spec.name or "")
        code, name = (match.group(1), match.group(2)) if match else (f"IDS{index:02d}", spec.name)
        aplicables = len(spec.applicable_entities)
        issues: list[Issue] = []

        # Un IDS escrito para otro esquema no puede dar por bueno el modelo
        if not spec.is_ifc_version:
            issues.append(
                Issue(
                    f"El modelo es {model.schema}, pero la regla exige {' o '.join(spec.ifcVersion)}",
                    requirement="versión de IFC",
                )
            )
        elif fuera_de_rango := _cardinalidad(spec, aplicables):
            issues.append(fuera_de_rango)

        por_elemento: list[Issue] = []
        for requirement in spec.requirements:
            pedido = exigencia(requirement, esquema)
            for failure in requirement.failures or []:
                elemento = failure["element"]
                por_elemento.append(
                    observacion(elemento, motivo(requirement, elemento, esquema, failure["reason"]), pedido)
                )
        # ifctester los entrega en un orden que cambia en cada corrida: por nivel y nombre se reparten mejor
        issues += sorted(por_elemento, key=lambda i: (i.storey or "", i.name or "", i.guid or "", i.requirement))

        results.append(
            CheckResult(
                code=code,
                name=name,
                passed=bool(spec.status) and not issues,
                source="ids",
                applicable=aplicables,
                failed=len(spec.failed_entities),
                issues=issues,
                trace=_tramo(spec.description, "Responde a"),
                basis=_tramo(spec.description, "Fuente:"),
                fix=spec.instructions or None,
            )
        )
    return results
