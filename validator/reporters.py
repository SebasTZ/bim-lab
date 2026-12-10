"""Exportadores de reportes de auditoría (HTML imprimible a PDF, Excel y comparación de revisiones).

Módulo pensado para la CLI local. `openpyxl` se importa de forma diferida para no
añadir dependencias al entorno WebAssembly (Pyodide).
"""
from __future__ import annotations

import html
from pathlib import Path


def _mapa_fallos(payload: dict) -> dict[tuple[str, str], dict]:
    """Indexa reglas fallidas por (archivo, codigo_regla)."""
    fallos: dict[tuple[str, str], dict] = {}
    for rep in payload.get("reports", []):
        archivo = rep.get("file", "")
        for chk in rep.get("checks", []):
            if not chk.get("passed"):
                fallos[(archivo, chk.get("code", ""))] = {
                    "file": archivo,
                    "code": chk.get("code", ""),
                    "name": chk.get("name", ""),
                    "source": chk.get("source", ""),
                    "details": chk.get("details", []),
                    "trace": chk.get("trace"),
                    "fix": chk.get("fix"),
                }
    return fallos


def compare_payloads(actual: dict, previo: dict) -> dict:
    """Compara el lote actual contra un reporte JSON previo para medir cierre de observaciones."""
    fallos_act = _mapa_fallos(actual)
    fallos_prev = _mapa_fallos(previo)

    claves_act = set(fallos_act)
    claves_prev = set(fallos_prev)

    cerradas = [fallos_prev[k] for k in sorted(claves_prev - claves_act)]
    persistentes = [fallos_act[k] for k in sorted(claves_act & claves_prev)]
    nuevas = [fallos_act[k] for k in sorted(claves_act - claves_prev)]

    veredictos_prev = {r.get("file"): r.get("verdict") for r in previo.get("reports", [])}
    veredictos_act = {r.get("file"): r.get("verdict") for r in actual.get("reports", [])}
    archivos = sorted(set(veredictos_prev) | set(veredictos_act))

    por_archivo = []
    for arch in archivos:
        vp = veredictos_prev.get(arch)
        va = veredictos_act.get(arch)
        if vp is None:
            cambio = "NUEVO"
        elif va is None:
            cambio = "AUSENTE"
        elif vp == "FAIL" and va == "PASS":
            cambio = "SUBSANADO"
        elif vp == "PASS" and va == "FAIL":
            cambio = "REGRESION"
        else:
            cambio = "SIN CAMBIO"
        por_archivo.append({"file": arch, "previo": vp or "-", "actual": va or "-", "cambio": cambio})

    return {
        "previo_generado": previo.get("generated_at", ""),
        "previo_ids": previo.get("ids", ""),
        "cerradas": cerradas,
        "persistentes": persistentes,
        "nuevas": nuevas,
        "por_archivo": por_archivo,
    }


def _esc(val: object) -> str:
    return html.escape("" if val is None else str(val))


def write_html_report(
    payload: dict,
    out_path: Path,
    titulo: str | None = None,
    comparacion: dict | None = None,
) -> None:
    """Genera un informe técnico HTML autocontenido con estilos de impresión A4 (PDF)."""
    reports = payload.get("reports", [])
    total = len(reports)
    aprobados = sum(1 for r in reports if r.get("verdict") == "PASS")
    rechazados = total - aprobados
    pct = round((aprobados / total) * 100) if total else 0
    total_fallos = sum(sum(1 for c in r.get("checks", []) if not c.get("passed")) for r in reports)
    titulo_doc = titulo or "Informe técnico de verificación de entregables BIM"

    estado_comp_map: dict[tuple[str, str], str] = {}
    if comparacion:
        for item in comparacion["persistentes"]:
            estado_comp_map[(item["file"], item["code"])] = "PERSISTENTE"
        for item in comparacion["nuevas"]:
            estado_comp_map[(item["file"], item["code"])] = "NUEVA"

    filas_resumen = []
    bloques_detalle = []

    for rep in reports:
        checks = rep.get("checks", [])
        ok_cnt = sum(1 for c in checks if c.get("passed"))
        fail_cnt = len(checks) - ok_cnt
        verdict = rep.get("verdict", "FAIL")
        cls_v = "ok" if verdict == "PASS" else "mal"
        etq_v = "APROBADO" if verdict == "PASS" else "RECHAZADO"

        filas_resumen.append(
            f"<tr>"
            f"<td class='mono'><strong>{_esc(rep.get('file'))}</strong></td>"
            f"<td class='mono'>{_esc(rep.get('schema') or 'desconocido')}</td>"
            f"<td class='num mono'>{ok_cnt}/{len(checks)}</td>"
            f"<td class='num mono'>{fail_cnt}</td>"
            f"<td><span class='badge {cls_v}'>{etq_v}</span></td>"
            f"</tr>"
        )

        filas_reglas = []
        for c in checks:
            paso = bool(c.get("passed"))
            cls_c = "ok" if paso else "mal"
            etq_c = "PASS" if paso else "FAIL"
            conteo = f"{c.get('applicable', 0) - c.get('failed', 0)}/{c.get('applicable', 0)}" if c.get("source") == "ids" else "-"
            tag_rev = ""
            if not paso and (rep.get("file"), c.get("code")) in estado_comp_map:
                etq_rev = estado_comp_map[(rep.get("file"), c.get("code"))]
                tag_rev = f" <span class='badge aviso'>{_esc(etq_rev)}</span>"

            detalles_html = ""
            if not paso:
                partes = []
                if c.get("details"):
                    items = "".join(f"<li>{_esc(d)}</li>" for d in c["details"])
                    partes.append(f"<ul class='det-list'>{items}</ul>")
                if c.get("trace"):
                    partes.append(f"<p class='traza'><strong>Traza:</strong> {_esc(c['trace'])}</p>")
                if c.get("fix"):
                    partes.append(f"<p class='fix'><strong>Cómo corregir:</strong> {_esc(c['fix'])}</p>")
                detalles_html = "".join(partes)

            filas_reglas.append(
                f"<tr>"
                f"<td><span class='badge {cls_c}'>{etq_c}</span>{tag_rev}</td>"
                f"<td class='mono'>{_esc(c.get('code'))}</td>"
                f"<td class='mono'>{_esc(c.get('source'))}</td>"
                f"<td><strong>{_esc(c.get('name'))}</strong>{detalles_html}</td>"
                f"<td class='num mono'>{_esc(conteo)}</td>"
                f"</tr>"
            )

        bloques_detalle.append(
            f"<article class='card {cls_v}'>"
            f"<div class='card-cab'>"
            f"<div><h3 class='mono'>{_esc(rep.get('file'))}</h3>"
            f"<p class='meta'>Esquema IFC: <strong>{_esc(rep.get('schema') or 'desconocido')}</strong> · {ok_cnt}/{len(checks)} reglas cumplidas</p></div>"
            f"<span class='badge {cls_v} grande'>{etq_v}</span>"
            f"</div>"
            f"<table><thead><tr><th>Estado</th><th>Código</th><th>Capa</th><th>Regla y detalle</th><th class='num'>Elementos</th></tr></thead>"
            f"<tbody>{''.join(filas_reglas)}</tbody></table>"
            f"</article>"
        )

    seccion_comp = ""
    if comparacion:
        c_cerr = len(comparacion["cerradas"])
        c_pers = len(comparacion["persistentes"])
        c_nuev = len(comparacion["nuevas"])
        filas_comp = "".join(
            f"<tr><td class='mono'>{_esc(x['file'])}</td><td class='mono'>{_esc(x['previo'])}</td>"
            f"<td class='mono'>{_esc(x['actual'])}</td><td><strong>{_esc(x['cambio'])}</strong></td></tr>"
            for x in comparacion["por_archivo"]
        )
        seccion_comp = (
            f"<section class='bloque'>"
            f"<h2>Comparación contra revisión anterior</h2>"
            f"<p class='meta'>Referencia previa: {_esc(comparacion['previo_generado'])} (IDS: <code>{_esc(comparacion['previo_ids'])}</code>)</p>"
            f"<div class='kpis'>"
            f"<div class='kpi ok'><span>Observaciones cerradas</span><strong>{c_cerr}</strong></div>"
            f"<div class='kpi aviso'><span>Persistentes</span><strong>{c_pers}</strong></div>"
            f"<div class='kpi mal'><span>Nuevas</span><strong>{c_nuev}</strong></div>"
            f"</div>"
            f"<table><thead><tr><th>Archivo</th><th>Rev. anterior</th><th>Rev. actual</th><th>Evolución</th></tr></thead>"
            f"<tbody>{filas_comp}</tbody></table>"
            f"</section>"
        )

    doc = f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{_esc(titulo_doc)}</title>
<style>
  :root {{ --azul:#173a5e; --tinta:#16222e; --gris:#4a5866; --linea:#d4cab8; --papel:#f7f4ee; --ok:#196840; --ok-bg:#dff0e5; --mal:#9e2f22; --mal-bg:#f6e1dc; --aviso:#7a4d00; --aviso-bg:#f5ebd2; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif; color:var(--tinta); background:#fff; line-height:1.45; }}
  .wrap {{ max-width:980px; margin:0 auto; padding:24px 20px 48px; }}
  header.top {{ border-bottom:3px solid var(--azul); padding-bottom:14px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }}
  header.top h1 {{ margin:0 0 4px; font-size:1.45rem; color:var(--azul); }}
  .meta {{ margin:2px 0; font-size:0.86rem; color:var(--gris); }}
  .mono {{ font-family:ui-monospace,Consolas,Menlo,monospace; font-size:0.88em; }}
  .kpis {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; margin:14px 0 20px; }}
  .kpi {{ border:1px solid var(--linea); border-left:4px solid var(--azul); background:var(--papel); padding:10px 12px; border-radius:4px; }}
  .kpi span {{ display:block; font-size:0.74rem; text-transform:uppercase; letter-spacing:0.04em; color:var(--gris); }}
  .kpi strong {{ font-size:1.35rem; color:var(--azul); }}
  .kpi.ok {{ border-left-color:var(--ok); }} .kpi.ok strong {{ color:var(--ok); }}
  .kpi.mal {{ border-left-color:var(--mal); }} .kpi.mal strong {{ color:var(--mal); }}
  .kpi.aviso {{ border-left-color:var(--aviso); }} .kpi.aviso strong {{ color:var(--aviso); }}
  h2 {{ font-size:1.1rem; color:var(--azul); margin:22px 0 8px; }}
  h3 {{ font-size:0.98rem; color:var(--azul); margin:0 0 2px; }}
  table {{ width:100%; border-collapse:collapse; font-size:0.84rem; margin-top:8px; }}
  th, td {{ border:1px solid var(--linea); padding:6px 8px; text-align:left; vertical-align:top; }}
  th {{ background:var(--papel); color:var(--azul); font-size:0.75rem; text-transform:uppercase; }}
  td.num, th.num {{ text-align:right; white-space:nowrap; }}
  .badge {{ display:inline-block; padding:2px 7px; border-radius:3px; font-family:ui-monospace,Consolas,monospace; font-size:0.72rem; font-weight:700; }}
  .badge.ok {{ background:var(--ok-bg); color:var(--ok); }}
  .badge.mal {{ background:var(--mal-bg); color:var(--mal); }}
  .badge.aviso {{ background:var(--aviso-bg); color:var(--aviso); }}
  .badge.grande {{ font-size:0.82rem; padding:4px 10px; }}
  .card {{ border:1px solid var(--linea); border-left:5px solid var(--azul); border-radius:4px; padding:12px 14px; margin:14px 0; break-inside:avoid; }}
  .card.ok {{ border-left-color:var(--ok); }} .card.mal {{ border-left-color:var(--mal); }}
  .card-cab {{ display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:6px; }}
  .det-list {{ margin:4px 0; padding-left:18px; color:var(--aviso); font-size:0.82rem; }}
  .traza {{ margin:4px 0 2px; font-size:0.82rem; color:var(--azul); }}
  .fix {{ margin:2px 0 0; font-size:0.82rem; color:var(--tinta); }}
  .bloque {{ margin-bottom:20px; }}
  .btn-print {{ padding:6px 12px; border:1px solid var(--azul); background:var(--azul); color:#fff; border-radius:4px; font-weight:600; cursor:pointer; }}
  footer {{ margin-top:28px; padding-top:10px; border-top:1px solid var(--linea); font-size:0.78rem; color:var(--gris); }}
  @media print {{
    @page {{ size:A4 portrait; margin:12mm; }}
    .no-print {{ display:none !important; }}
    .wrap {{ padding:0; max-width:none; }}
    th, .badge, .kpi {{ -webkit-print-color-adjust:exact; print-color-adjust:exact; }}
  }}
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <h1>{_esc(titulo_doc)}</h1>
      <p class="meta">IDS aplicado: <code class="mono">{_esc(payload.get("ids"))}</code> · Fecha: <span class="mono">{_esc(payload.get("generated_at"))}</span></p>
    </div>
    <button class="btn-print no-print" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </header>

  <section class="kpis">
    <div class="kpi"><span>Entregables auditados</span><strong>{total}</strong></div>
    <div class="kpi ok"><span>Aprobados</span><strong>{aprobados} ({pct} %)</strong></div>
    <div class="kpi mal"><span>Rechazados</span><strong>{rechazados}</strong></div>
    <div class="kpi aviso"><span>Reglas con observación</span><strong>{total_fallos}</strong></div>
  </section>

  {seccion_comp}

  <section class="bloque">
    <h2>Resumen por entregable</h2>
    <table>
      <thead><tr><th>Archivo</th><th>Esquema IFC</th><th class="num">Reglas cumplidas</th><th class="num">Observaciones</th><th>Veredicto</th></tr></thead>
      <tbody>{''.join(filas_resumen)}</tbody>
    </table>
  </section>

  <section class="bloque">
    <h2>Detalle técnico por archivo</h2>
    {''.join(bloques_detalle)}
  </section>

  <footer>
    Generado por <strong>bim-lab</strong> (verificación de contenedor ISO 19650 + contenido IDS 1.0 con IfcOpenShell/ifctester).
  </footer>
</div>
</body>
</html>
"""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(doc, encoding="utf-8")


def write_excel_report(
    payload: dict,
    out_path: Path,
    titulo: str | None = None,
    comparacion: dict | None = None,
) -> None:
    """Genera un libro Excel (.xlsx) con hojas Resumen, Observaciones, Detalle_Reglas y Comparacion."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill

    wb = Workbook()
    azul_fill = PatternFill("solid", fgColor="173A5E")
    ok_fill = PatternFill("solid", fgColor="DFF0E5")
    mal_fill = PatternFill("solid", fgColor="F6E1DC")
    aviso_fill = PatternFill("solid", fgColor="F5EBD2")
    hdr_font = Font(bold=True, color="FFFFFF")
    bold = Font(bold=True)
    ok_font = Font(bold=True, color="196840")
    mal_font = Font(bold=True, color="9E2F22")
    wrap = Alignment(wrap_text=True, vertical="top")

    def estilizar_cabecera(ws, row_idx: int) -> None:
        for cell in ws[row_idx]:
            cell.fill = azul_fill
            cell.font = hdr_font
            cell.alignment = Alignment(vertical="center")

    def ajustar_anchos(ws, anchos: dict[str, int]) -> None:
        for col, w in anchos.items():
            ws.column_dimensions[col].width = w

    reports = payload.get("reports", [])
    total = len(reports)
    aprobados = sum(1 for r in reports if r.get("verdict") == "PASS")

    # --- Hoja 1: Resumen ---
    ws_res = wb.active
    ws_res.title = "Resumen"
    ws_res["A1"] = titulo or "Informe técnico de verificación de entregables BIM"
    ws_res["A1"].font = Font(bold=True, size=13, color="173A5E")
    ws_res["A2"] = f"IDS: {payload.get('ids', '')}  |  Fecha: {payload.get('generated_at', '')}  |  Aprobados: {aprobados}/{total}"
    ws_res.append([])
    ws_res.append(["Archivo", "Esquema IFC", "Reglas cumplidas", "Total reglas", "% Cumplimiento", "Observaciones", "Veredicto"])
    estilizar_cabecera(ws_res, 4)
    ws_res.freeze_panes = "A5"

    for rep in reports:
        checks = rep.get("checks", [])
        ok_cnt = sum(1 for c in checks if c.get("passed"))
        tot_cnt = len(checks)
        pct = round((ok_cnt / tot_cnt) * 100, 1) if tot_cnt else 0.0
        ver = "APROBADO" if rep.get("verdict") == "PASS" else "RECHAZADO"
        ws_res.append([rep.get("file"), rep.get("schema") or "desconocido", ok_cnt, tot_cnt, pct, tot_cnt - ok_cnt, ver])
        cel = ws_res.cell(row=ws_res.max_row, column=7)
        cel.fill = ok_fill if ver == "APROBADO" else mal_fill
        cel.font = ok_font if ver == "APROBADO" else mal_font

    ws_res.auto_filter.ref = f"A4:G{ws_res.max_row}"
    ajustar_anchos(ws_res, {"A": 36, "B": 14, "C": 16, "D": 14, "E": 15, "F": 15, "G": 15})

    # --- Hoja 2: Observaciones (una fila por incumplimiento, lista para repartir correcciones) ---
    ws_obs = wb.create_sheet("Observaciones")
    estado_comp_map: dict[tuple[str, str], str] = {}
    if comparacion:
        for item in comparacion["persistentes"]:
            estado_comp_map[(item["file"], item["code"])] = "PERSISTENTE"
        for item in comparacion["nuevas"]:
            estado_comp_map[(item["file"], item["code"])] = "NUEVA"

    ws_obs.append(["Archivo", "Capa", "Código", "Regla", "Detalle de incidencia", "Traza PIR", "Cómo corregir", "Evolución"])
    estilizar_cabecera(ws_obs, 1)
    ws_obs.freeze_panes = "A2"

    for rep in reports:
        for c in rep.get("checks", []):
            if c.get("passed"):
                continue
            ev = estado_comp_map.get((rep.get("file"), c.get("code")), "-")
            detalles = c.get("details") or ["Incumplimiento registrado"]
            for d in detalles:
                ws_obs.append([
                    rep.get("file"),
                    c.get("source"),
                    c.get("code"),
                    c.get("name"),
                    d,
                    c.get("trace") or "",
                    c.get("fix") or "",
                    ev,
                ])
                for col_i in range(1, 9):
                    ws_obs.cell(row=ws_obs.max_row, column=col_i).alignment = wrap

    ws_obs.auto_filter.ref = f"A1:H{max(1, ws_obs.max_row)}"
    ajustar_anchos(ws_obs, {"A": 32, "B": 13, "C": 10, "D": 28, "E": 46, "F": 36, "G": 38, "H": 14})

    # --- Hoja 3: Detalle_Reglas ---
    ws_det = wb.create_sheet("Detalle_Reglas")
    ws_det.append(["Archivo", "Capa", "Código", "Regla", "Resultado", "Aplicables", "Fallidos"])
    estilizar_cabecera(ws_det, 1)
    ws_det.freeze_panes = "A2"
    for rep in reports:
        for c in rep.get("checks", []):
            res_txt = "PASS" if c.get("passed") else "FAIL"
            ws_det.append([
                rep.get("file"),
                c.get("source"),
                c.get("code"),
                c.get("name"),
                res_txt,
                c.get("applicable", 0),
                c.get("failed", 0),
            ])
            cel = ws_det.cell(row=ws_det.max_row, column=5)
            cel.fill = ok_fill if res_txt == "PASS" else mal_fill
            cel.font = ok_font if res_txt == "PASS" else mal_font

    ws_det.auto_filter.ref = f"A1:G{max(1, ws_det.max_row)}"
    ajustar_anchos(ws_det, {"A": 34, "B": 13, "C": 10, "D": 32, "E": 12, "F": 12, "G": 12})

    # --- Hoja 4: Comparacion (solo si se proveyó revisión anterior) ---
    if comparacion:
        ws_cmp = wb.create_sheet("Comparacion")
        ws_cmp.append(["Estado", "Archivo", "Código", "Regla", "Traza PIR"])
        estilizar_cabecera(ws_cmp, 1)
        ws_cmp.freeze_panes = "A2"
        for estado_etq, lista, fill in (
            ("CERRADA", comparacion["cerradas"], ok_fill),
            ("PERSISTENTE", comparacion["persistentes"], aviso_fill),
            ("NUEVA", comparacion["nuevas"], mal_fill),
        ):
            for item in lista:
                ws_cmp.append([estado_etq, item["file"], item["code"], item["name"], item.get("trace") or ""])
                c_est = ws_cmp.cell(row=ws_cmp.max_row, column=1)
                c_est.fill = fill
                c_est.font = bold
        ws_cmp.auto_filter.ref = f"A1:E{max(1, ws_cmp.max_row)}"
        ajustar_anchos(ws_cmp, {"A": 15, "B": 34, "C": 10, "D": 32, "E": 40})

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(str(out_path))
