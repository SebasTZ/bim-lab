"""CLI del validador de entregables BIM.

Uso:
    python -m validator samples
    python -m validator modelo.ifc --ids ids/otra.ids
    python -m validator samples --json reports/rev1.json --html reports/rev1.html --excel reports/rev1.xlsx --bcf reports/rev1.bcfzip
    python -m validator samples --comparar reports/rev1.json --html reports/rev2.html
    python -m validator samples/cstm --config proyectos/CSTM.toml --hito H-03

Códigos de salida (útiles para CI / hooks de Git):
    0 = todos los entregables aprobados (y, con --hito, entrega completa)
    1 = al menos un entregable rechazado, o faltan modelos del hito
    2 = error de uso o configuración
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path

from .audit import armar_reporte, audit_file, audit_task
from .bcf import write_bcf
from .comparacion import comparar
from .console import print_delivery, print_manual, print_report
from .ids_builder import MatrizInvalida
from .midp import hitos_de
from .models import AuditReport
from .proyecto import ConfiguracionInvalida, Reglas, cargar_reglas
from .reporters import write_excel_report, write_html_report


def _collect(paths: list[str]) -> list[Path]:
    files: list[Path] = []
    for raw in paths:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(f for f in p.iterdir() if f.suffix.lower() == ".ifc"))
        elif p.exists():
            files.append(p)
        else:
            print(f"Aviso: no existe '{p}'", file=sys.stderr)
    return files


def _run_batch(files: list[Path], reglas: Reglas, workers: int) -> list[AuditReport]:
    if workers <= 1 or len(files) <= 1:
        return [audit_file(f, reglas) for f in files]
    with ProcessPoolExecutor(max_workers=min(workers, len(files))) as pool:
        return list(pool.map(audit_task, [(f, reglas) for f in files]))


def _leer_previo(ruta: str) -> dict:
    try:
        return json.loads(Path(ruta).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ConfiguracionInvalida(f"no se encontró el reporte previo '{ruta}'") from None
    except json.JSONDecodeError as exc:
        raise ConfiguracionInvalida(f"el reporte previo '{ruta}' no es JSON válido: {exc}") from exc


def _argumentos() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="validator", description="Validador de entregables BIM (ISO 19650 + IDS)")
    parser.add_argument("paths", nargs="+", help="Archivos .ifc o carpetas")
    parser.add_argument("--config", default="lab.toml", help="Reglas del proyecto (por defecto: lab.toml)")
    parser.add_argument("--ids", help="Aplicar otro .ids. Omite la capa 3 y el MIDP, que son del proyecto")
    parser.add_argument("--sin-nombre", action="store_true", help="No revisar la nomenclatura del archivo (N01)")
    parser.add_argument("--hito", help="Comprobar que llegaron todos los modelos del MIDP para ese hito (ej. H-03)")
    parser.add_argument("--json", help="Guardar el reporte completo en JSON")
    parser.add_argument("--html", help="Guardar el informe en HTML imprimible a PDF (A4)")
    parser.add_argument("--excel", help="Guardar el reporte consolidado en Excel (.xlsx)")
    parser.add_argument("--bcf", help="Guardar las observaciones en BCF 2.1 (.bcfzip) para abrirlas en software BIM")
    parser.add_argument("--comparar", help="Reporte JSON previo: mide qué observaciones se cerraron, siguen o son nuevas")
    parser.add_argument("--titulo", help="Título opcional para los reportes HTML y Excel")
    parser.add_argument(
        "--workers",
        type=int,
        default=0,
        help="Procesos en paralelo (0 = automático según CPU para lotes de 4+ archivos; 1 = secuencial)",
    )
    return parser


def main() -> int:
    # En Windows, al redirigir la salida a un archivo no se usa UTF-8 y los símbolos del informe la harían fallar
    for flujo in (sys.stdout, sys.stderr):
        flujo.reconfigure(encoding="utf-8")
    args = _argumentos().parse_args()

    try:
        reglas = cargar_reglas(
            Path(args.config), ids=Path(args.ids) if args.ids else None, revisar_nombre=not args.sin_nombre
        )
        previo = _leer_previo(args.comparar) if args.comparar else None
        if args.hito:
            hitos = sorted({h for e in (reglas.midp or {}).get("entregable", []) for h in hitos_de(e)})
            if args.hito not in hitos:
                disponibles = f"El MIDP tiene: {', '.join(hitos)}" if hitos else "Este proyecto no declara un MIDP"
                raise ConfiguracionInvalida(f"no hay entregables para el hito '{args.hito}'. {disponibles}")
    except MatrizInvalida as exc:
        print(f"Error: la matriz de requisitos no es válida:\n{exc}", file=sys.stderr)
        return 2
    except ConfiguracionInvalida as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    files = _collect(args.paths)
    if not files:
        print("Error: no hay archivos .ifc para auditar", file=sys.stderr)
        return 2

    workers = args.workers if args.workers > 0 else (min(os.cpu_count() or 1, 4) if len(files) >= 4 else 1)
    reports = _run_batch(files, reglas, workers)
    for report in reports:
        print_report(report)

    lote = armar_reporte(reports, reglas, datetime.now().isoformat(timespec="seconds"), args.hito)
    if "delivery" in lote:
        print_delivery(lote["delivery"])
    print_manual(lote["manual_review"])

    approved = sum(r.passed for r in reports)
    print(f"Resumen: {approved}/{len(reports)} entregable(s) aprobado(s) con '{reglas.ids.name}'")

    comparacion = None
    if previo is not None:
        try:
            comparacion = lote["comparison"] = comparar(lote, previo)
        except ValueError as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 2
        print(
            f"Comparación con la revisión previa: {len(comparacion['cerradas'])} cerrada(s), "
            f"{len(comparacion['persistentes'])} persistente(s), {len(comparacion['nuevas'])} nueva(s)"
        )

    if args.json:
        out = Path(args.json)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(lote, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Reporte JSON: {out}")
    if args.html:
        write_html_report(lote, Path(args.html), titulo=args.titulo, comparacion=comparacion)
        print(f"Reporte HTML (imprimible a PDF): {args.html}")
    if args.excel:
        write_excel_report(lote, Path(args.excel), titulo=args.titulo, comparacion=comparacion)
        print(f"Reporte Excel: {args.excel}")
    if args.bcf:
        incidencias = write_bcf(lote, Path(args.bcf))
        print(f"Incidencias BCF: {args.bcf} ({incidencias})")

    completa = not lote.get("delivery", {}).get("faltantes")
    return 0 if approved == len(reports) and completa else 1


if __name__ == "__main__":
    sys.exit(main())
