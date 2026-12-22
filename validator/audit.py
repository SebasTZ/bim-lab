"""Orquestador: combina las capas de validación en un AuditReport."""
from __future__ import annotations

import hashlib
from pathlib import Path

import ifcopenshell

from .coherencia import check_coherencia, check_guids
from .ids_builder import pendientes_manuales
from .ids_check import check_ids
from .midp import check_previsto, cobertura
from .models import AuditReport, CheckResult, Issue
from .naming import check_filename
from .proyecto import Reglas

FORMATO = 2  # Versión del reporte JSON. La 1 no guardaba las observaciones por elemento


def _lectura(ok: bool, problema: str = "") -> CheckResult:
    return CheckResult(
        code="E01",
        name="Archivo IFC legible y completo",
        passed=ok,
        source="contenedor",
        issues=[] if ok else [Issue(problema, requirement="archivo legible")],
        fix=None if ok else "Vuelva a exportar o a descargar el archivo y compruebe que abre en un visor IFC.",
    )


def _esta_completo(contenido: bytes) -> bool:
    """Un IFC termina en END-ISO-10303-21. Si falta, la copia o la descarga se cortó."""
    return b"END-ISO-10303-21" in contenido[-2048:]


def _software(modelo: ifcopenshell.file) -> str | None:
    """Aplicación que exportó el modelo, según IfcApplication."""
    try:
        app = next(iter(modelo.by_type("IfcApplication")), None)
    except RuntimeError:
        return None
    if app is None:
        return None
    nombre, version = app.ApplicationFullName or "", app.Version or ""
    return nombre if version in nombre else f"{nombre} {version}".strip()


def audit_file(path: Path, reglas: Reglas) -> AuditReport:
    """Audita un archivo con las tres capas. Nunca lanza por un archivo dañado: lo reporta."""
    contenido = path.read_bytes()
    report = AuditReport(file=path, schema=None, sha256=hashlib.sha256(contenido).hexdigest())

    # Capa 1: contenedor (no requiere abrir el modelo)
    if reglas.naming is not None:
        report.checks.append(check_filename(path, reglas.naming))

    problema, modelo = "", None
    if not _esta_completo(contenido):
        problema = "El archivo está cortado: falta la marca de cierre END-ISO-10303-21"
    else:
        try:
            modelo = ifcopenshell.open(str(path))
        except Exception as exc:  # corrupto, no es IFC, etc.
            problema = f"No se pudo leer el modelo: {exc}"
    del contenido

    report.schema = modelo.schema if modelo is not None else None
    if reglas.midp is not None:
        report.checks.append(check_previsto(path, reglas.midp, report.schema))
    report.checks.append(_lectura(modelo is not None, problema))
    if modelo is None:
        return report  # sin modelo no hay contenido que validar

    proyecto = next(iter(modelo.by_type("IfcProject")), None)
    if proyecto is not None:
        report.project_guid, report.project_name = proyecto.GlobalId, proyecto.Name
    report.authoring = _software(modelo)
    # Los vanos (IfcOpeningElement) también son IfcElement, pero no son piezas del edificio
    report.elements = sum(not e.is_a("IfcFeatureElement") for e in modelo.by_type("IfcElement"))
    report.checks.append(check_guids(modelo))

    # Capa 2: contenido, elemento por elemento (IDS)
    report.checks.extend(check_ids(modelo, reglas.ids))

    # Capa 3: coherencia del conjunto (Python)
    if reglas.matriz is not None:
        report.checks.extend(check_coherencia(modelo, reglas.matriz))
    return report


def audit_task(task: tuple[Path, Reglas]) -> AuditReport:
    """Envoltorio serializable para ejecutar `audit_file` en ProcessPoolExecutor."""
    return audit_file(*task)


def armar_reporte(reports: list[AuditReport], reglas: Reglas, generado: str, hito: str | None = None) -> dict:
    """Reporte del lote en la forma que consumen el JSON, el HTML, el Excel, el BCF y la web."""
    lote = {
        "format": FORMATO,
        "generated_at": generado,
        "project": reglas.codigo,
        "ids": reglas.ids.name,
        "manual_review": pendientes_manuales(reglas.matriz),
        "reports": [r.to_dict() for r in reports],
    }
    if reglas.midp is not None and hito:
        lote["delivery"] = cobertura(reglas.midp, [r.file.name for r in reports], hito)
    return lote
