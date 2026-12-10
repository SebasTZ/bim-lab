"""CLI del validador de entregables BIM.

Uso:
    python -m validator samples\\
    python -m validator modelo.ifc --ids ids\\otra.ids
    python -m validator samples\\ --json reports\\rev1.json --html reports\\rev1.html --excel reports\\rev1.xlsx
    python -m validator samples\\ --comparar reports\\rev1.json --html reports\\rev2.html

Códigos de salida (útiles para CI / hooks de Git):
    0 = todos los entregables aprobados
    1 = al menos un entregable rechazado
    2 = error de uso o configuración
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tomllib
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from pathlib import Path

from .audit import audit_file, audit_task
from .console import print_report
from .models import AuditReport
from .reporters import compare_payloads, write_excel_report, write_html_report


def _collect(paths: list[str]) -> list[Path]:
    files: list[Path] = []
    for raw in paths:
        p = Path(raw)
        if p.is_dir():
            files.extend(sorted(p.glob("*.ifc")))
        elif p.exists():
            files.append(p)
        else:
            print(f"Aviso: no existe '{p}'", file=sys.stderr)
    return files


def _run_batch(files: list[Path], ids_path: Path, naming_cfg: dict, workers: int) -> list[AuditReport]:
    if workers <= 1 or len(files) <= 1:
        return [audit_file(f, ids_path, naming_cfg) for f in files]
    max_w = min(workers, len(files))
    tasks = [(f, ids_path, naming_cfg) for f in files]
    with ProcessPoolExecutor(max_workers=max_w) as pool:
        return list(pool.map(audit_task, tasks))


def main() -> int:
    parser = argparse.ArgumentParser(prog="validator", description="Validador de entregables BIM (ISO 19650 + IDS)")
    parser.add_argument("paths", nargs="+", help="Archivos .ifc o carpetas")
    parser.add_argument("--config", default="lab.toml", help="Configuración de reglas (default: lab.toml)")
    parser.add_argument("--ids", help="Archivo .ids (por defecto, el definido en la configuración)")
    parser.add_argument("--json", help="Guardar el reporte en JSON")
    parser.add_argument("--html", help="Guardar el informe técnico en HTML imprimible a PDF (A4)")
    parser.add_argument("--excel", help="Guardar el reporte consolidado en Excel (.xlsx)")
    parser.add_argument("--comparar", help="Comparar contra un reporte JSON previo para medir cierre de observaciones")
    parser.add_argument("--titulo", help="Título opcional para los reportes HTML y Excel")
    parser.add_argument(
        "--workers",
        type=int,
        default=0,
        help="Procesos en paralelo (0 = automático según CPU para lotes de 2+ archivos; 1 = secuencial)",
    )
    args = parser.parse_args()

    try:
        config = tomllib.loads(Path(args.config).read_text(encoding="utf-8"))
    except FileNotFoundError:
        print(f"Error: no se encontró la configuración '{args.config}'", file=sys.stderr)
        return 2

    ids_path = Path(args.ids or config["ids"]["default"])
    if not ids_path.exists():
        print(f"Error: no se encontró el IDS '{ids_path}'", file=sys.stderr)
        return 2

    previo: dict | None = None
    if args.comparar:
        prev_path = Path(args.comparar)
        if not prev_path.exists():
            print(f"Error: no se encontró el reporte previo '{prev_path}'", file=sys.stderr)
            return 2
        try:
            previo = json.loads(prev_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            print(f"Error: el reporte previo '{prev_path}' no es JSON válido: {exc}", file=sys.stderr)
            return 2

    files = _collect(args.paths)
    if not files:
        print("Error: no hay archivos .ifc para auditar", file=sys.stderr)
        return 2

    workers = args.workers if args.workers > 0 else (min(os.cpu_count() or 1, 4) if len(files) >= 4 else 1)
    reports = _run_batch(files, ids_path, config["naming"], workers)
    for report in reports:
        print_report(report)

    approved = sum(r.passed for r in reports)
    print(f"Resumen: {approved}/{len(reports)} entregable(s) aprobado(s) con '{ids_path.name}'")

    payload = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "ids": ids_path.name,
        "reports": [r.to_dict() for r in reports],
    }

    comparacion = compare_payloads(payload, previo) if previo is not None else None
    if comparacion is not None:
        payload["comparison"] = comparacion
        print(
            f"Comparación vs. revisión previa: "
            f"{len(comparacion['cerradas'])} cerrada(s), "
            f"{len(comparacion['persistentes'])} persistente(s), "
            f"{len(comparacion['nuevas'])} nueva(s)"
        )

    if args.json:
        out = Path(args.json)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Reporte JSON: {out}")

    if args.html:
        out_html = Path(args.html)
        write_html_report(payload, out_html, titulo=args.titulo, comparacion=comparacion)
        print(f"Reporte HTML (imprimible a PDF): {out_html}")

    if args.excel:
        out_xlsx = Path(args.excel)
        write_excel_report(payload, out_xlsx, titulo=args.titulo, comparacion=comparacion)
        print(f"Reporte Excel: {out_xlsx}")

    return 0 if approved == len(reports) else 1


if __name__ == "__main__":
    sys.exit(main())
