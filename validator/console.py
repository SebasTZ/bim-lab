"""Salida en consola del reporte de auditoría."""
from __future__ import annotations

import os
import sys

from .models import AuditReport, CheckResult

# Activa los códigos de color ANSI en la consola clásica de Windows
if os.name == "nt":
    os.system("")

_USE_COLOR = sys.stdout.isatty() and "NO_COLOR" not in os.environ
_LINE = "─" * 72
_SECCIONES = (
    ("contenedor", "Capa 1 · Contenedor"),
    ("ids", "Capa 2 · Contenido (IDS)"),
    ("coherencia", "Capa 3 · Coherencia del modelo"),
)


def _c(text: str, code: str) -> str:
    return f"\033[{code}m{text}\033[0m" if _USE_COLOR else text


def _tag(check: CheckResult) -> str:
    if not check.passed:
        return _c("[FAIL]", "1;31")
    return _c("[ -- ]", "90") if check.not_applicable else _c("[PASS]", "1;32")


def print_report(report: AuditReport) -> None:
    print(_c(_LINE, "90"))
    print(_c(f"AUDITORÍA: {report.file.name}", "1;36"))
    ficha = [f"Esquema IFC: {report.schema or 'desconocido'}"]
    if report.elements:
        ficha.append(f"{report.elements} elemento{'s' if report.elements != 1 else ''}")
    if report.authoring:
        ficha.append(report.authoring)
    print(" · ".join(ficha))
    print(_c(_LINE, "90"))

    for source, title in _SECCIONES:
        checks = [c for c in report.checks if c.source == source]
        if not checks:
            continue
        print(_c(title, "1"))
        for check in checks:
            counts = ""
            if source != "contenedor":
                counts = "  (sin elementos que evaluar)" if check.not_applicable else (
                    f"  ({check.applicable - check.failed}/{check.applicable})"
                )
            print(f"  {_tag(check)} {check.code}  {check.name}{_c(counts, '90')}")
            for detail in check.details:
                print(_c(f"         • {detail}", "33"))
            if not check.passed and check.trace:
                print(_c(f"         ↳ {check.trace}", "36"))
            if not check.passed and check.basis:
                print(_c(f"         ↳ {check.basis}", "36"))
            if not check.passed and check.fix:
                print(_c(f"         ↳ Cómo corregir: {check.fix}", "36"))

    total = len(report.checks)
    ok = sum(c.passed for c in report.checks)
    print(_c(_LINE, "90"))
    verdict = _c("ENTREGABLE APROBADO", "1;30;42") if report.passed else _c("ENTREGABLE RECHAZADO", "1;37;41")
    print(f"{verdict}  {ok}/{total} reglas cumplidas")
    print()


def print_delivery(entrega: dict) -> None:
    """Cobertura del hito según el MIDP."""
    print(_c(f"Entrega del hito {entrega['hito']}: {len(entrega['recibidos'])} de {entrega['programados']} modelo(s) IFC", "1"))
    for e in entrega["faltantes"]:
        print(_c(f"  [FALTA] {e['contenedor']}  {e.get('titulo', '')}", "31"))
    for archivo in entrega["fuera_del_hito"]:
        print(_c(f"  [NO PREVISTO] {archivo}", "33"))
    if entrega["revision_manual"]:
        print(_c(f"  {len(entrega['revision_manual'])} entregable(s) en otros formatos: revisión manual", "90"))
    print()


def print_manual(pendientes: list[dict]) -> None:
    if not pendientes:
        return
    print(_c(f"Pendiente de revisión humana ({len(pendientes)}): ninguna regla automática lo cubre", "1"))
    for p in pendientes:
        print(f"  {p['code']}  {p['name']}")
    print()
