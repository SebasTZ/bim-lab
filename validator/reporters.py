"""Informe HTML imprimible (A4/PDF) y libro Excel del lote auditado.

Ambos parten del mismo diccionario que se guarda en JSON (`audit.armar_reporte`),
así que la CLI y la web entregan exactamente los mismos informes.
"""
from __future__ import annotations

import html
import io
from pathlib import Path

CAPAS = {
    "contenedor": "Capa 1 · Contenedor",
    "ids": "Capa 2 · Contenido (IDS)",
    "coherencia": "Capa 3 · Coherencia",
}
_MAX_FILAS_HTML = 40  # Por regla: el informe se imprime. El Excel y el JSON las llevan todas


def _esc(val: object) -> str:
    return html.escape("" if val is None else str(val))


def _estado(chk: dict) -> tuple[str, str]:
    """(clase CSS, texto) del resultado de una regla."""
    if not chk.get("passed"):
        return "mal", "FALLA"
    return ("neutro", "SIN CASOS") if chk.get("not_applicable") else ("ok", "CUMPLE")


def _conteo(chk: dict) -> str:
    if chk.get("source") == "contenedor":
        return "-"
    total = chk.get("applicable", 0)
    return f"{total - chk.get('failed', 0)}/{total}"


def _evolucion(comparacion: dict | None) -> dict[tuple, str]:
    """Etiqueta NUEVA / PERSISTENTE por observación, si hay una revisión previa."""
    if not comparacion:
        return {}
    return {
        (o["file"], o["code"], o.get("guid"), o.get("requirement")): etiqueta
        for etiqueta, grupo in (("PERSISTENTE", "persistentes"), ("NUEVA", "nuevas"))
        for o in comparacion[grupo]
    }


# ───────────────────────────── HTML ─────────────────────────────

_CSS = """
  :root { --azul:#173a5e; --tinta:#16222e; --gris:#4a5866; --linea:#d4cab8; --papel:#f7f4ee; --ok:#196840; --ok-bg:#dff0e5; --mal:#9e2f22; --mal-bg:#f6e1dc; --aviso:#7a4d00; --aviso-bg:#f5ebd2; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif; color:var(--tinta); background:#fff; line-height:1.45; }
  .wrap { max-width:980px; margin:0 auto; padding:24px 20px 48px; }
  header.top { border-bottom:3px solid var(--azul); padding-bottom:14px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }
  header.top h1 { margin:0 0 4px; font-size:1.45rem; color:var(--azul); }
  .meta { margin:2px 0; font-size:0.86rem; color:var(--gris); overflow-wrap:anywhere; }
  .mono { font-family:ui-monospace,Consolas,Menlo,monospace; font-size:0.88em; }
  .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; margin:14px 0 20px; }
  .kpi { border:1px solid var(--linea); border-left:4px solid var(--azul); background:var(--papel); padding:10px 12px; border-radius:4px; }
  .kpi span { display:block; font-size:0.74rem; text-transform:uppercase; letter-spacing:0.04em; color:var(--gris); }
  .kpi strong { font-size:1.35rem; color:var(--azul); }
  .kpi.ok { border-left-color:var(--ok); } .kpi.ok strong { color:var(--ok); }
  .kpi.mal { border-left-color:var(--mal); } .kpi.mal strong { color:var(--mal); }
  .kpi.aviso { border-left-color:var(--aviso); } .kpi.aviso strong { color:var(--aviso); }
  h2 { font-size:1.1rem; color:var(--azul); margin:22px 0 8px; }
  h3 { font-size:0.98rem; color:var(--azul); margin:0 0 2px; overflow-wrap:anywhere; }
  table { width:100%; border-collapse:collapse; font-size:0.84rem; margin-top:8px; }
  th, td { border:1px solid var(--linea); padding:6px 8px; text-align:left; vertical-align:top; overflow-wrap:anywhere; }
  th { background:var(--papel); color:var(--azul); font-size:0.75rem; text-transform:uppercase; overflow-wrap:normal; }
  td.num, th.num { text-align:right; white-space:nowrap; }
  .badge { display:inline-block; padding:2px 7px; border-radius:3px; font-family:ui-monospace,Consolas,monospace; font-size:0.72rem; font-weight:700; white-space:nowrap; }
  .badge.ok { background:var(--ok-bg); color:var(--ok); }
  .badge.mal { background:var(--mal-bg); color:var(--mal); }
  .badge.aviso { background:var(--aviso-bg); color:var(--aviso); }
  .badge.neutro { background:var(--papel); color:var(--gris); }
  .badge.grande { font-size:0.82rem; padding:4px 10px; }
  .card { border:1px solid var(--linea); border-left:5px solid var(--azul); border-radius:4px; padding:12px 14px; margin:14px 0; }
  .card.ok { border-left-color:var(--ok); } .card.mal { border-left-color:var(--mal); }
  .card-cab { display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:6px; }
  .obs { margin:6px 0 4px; font-size:0.8rem; }
  .obs td, .obs th { padding:3px 6px; }
  .traza { margin:4px 0 2px; font-size:0.82rem; color:var(--azul); }
  .fix { margin:2px 0 0; font-size:0.82rem; color:var(--tinta); }
  .bloque { margin-bottom:20px; }
  .btn-print { padding:6px 12px; border:1px solid var(--azul); background:var(--azul); color:#fff; border-radius:4px; font-weight:600; cursor:pointer; }
  .firma { display:grid; grid-template-columns:1fr 1fr; gap:40px; margin-top:56px; }
  .firma div { border-top:1px solid var(--tinta); padding-top:6px; font-size:0.84rem; text-align:center; }
  footer { margin-top:28px; padding-top:10px; border-top:1px solid var(--linea); font-size:0.78rem; color:var(--gris); }
  @media print {
    @page { size:A4 portrait; margin:12mm; }
    .no-print { display:none !important; }
    .wrap { padding:0; max-width:none; }
    tr, .kpi, .firma { break-inside:avoid; }
    th, .badge, .kpi { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  }
"""


def _pagina(titulo: str, meta: str, cuerpo: str) -> str:
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{_esc(titulo)}</title>
<style>{_CSS}</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <h1>{_esc(titulo)}</h1>
      <p class="meta">{meta}</p>
    </div>
    <button class="btn-print no-print" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </header>
  {cuerpo}
  <footer>
    Generado por <strong>bim-lab</strong>: contenedor ISO 19650, contenido IDS 1.0 (IfcOpenShell/ifctester) y coherencia del modelo.
    El resultado automático no reemplaza la revisión de un profesional.
  </footer>
</div>
</body>
</html>
"""


def _tabla_observaciones(rep: dict, chk: dict, evolucion: dict) -> str:
    issues = chk.get("issues", [])
    con_elemento = any(i.get("guid") for i in issues)
    filas = []
    for i in issues[:_MAX_FILAS_HTML]:
        etiqueta = evolucion.get((rep["file"], chk["code"], i.get("guid"), i.get("requirement")))
        marca = f" <span class='badge aviso'>{etiqueta}</span>" if etiqueta else ""
        if con_elemento:
            quien = (
                f"<strong>{_esc(i.get('name') or '-')}</strong><br><span class='mono'>{_esc(i.get('ifc_class'))} · {_esc(i.get('guid'))}</span>"
                if i.get("guid")
                else "Todo el modelo"
            )
            filas.append(f"<tr><td>{quien}</td><td>{_esc(i.get('storey') or '-')}</td><td>{_esc(i['message'])}{marca}</td></tr>")
        else:
            filas.append(f"<tr><td>{_esc(i['message'])}{marca}</td></tr>")
    cabecera = "<tr><th>Elemento</th><th>Nivel</th><th>Qué se observa</th></tr>" if con_elemento else "<tr><th>Qué se observa</th></tr>"
    resto = len(issues) - _MAX_FILAS_HTML
    nota = f"<p class='meta'>Se muestran {_MAX_FILAS_HTML} de {len(issues)}. El Excel y el JSON traen la lista completa.</p>" if resto > 0 else ""
    return f"<table class='obs'><thead>{cabecera}</thead><tbody>{''.join(filas)}</tbody></table>{nota}"


def _tarjeta(rep: dict, evolucion: dict) -> str:
    checks = rep.get("checks", [])
    ok_cnt = sum(1 for c in checks if c.get("passed"))
    clase, veredicto = ("ok", "APROBADO") if rep.get("verdict") == "PASS" else ("mal", "RECHAZADO")

    filas = []
    for c in checks:
        cls_c, txt_c = _estado(c)
        detalle = ""
        if not c.get("passed"):
            detalle = _tabla_observaciones(rep, c, evolucion)
            if c.get("trace"):
                detalle += f"<p class='traza'>{_esc(c['trace'])}</p>"
            if c.get("basis"):
                detalle += f"<p class='traza'>{_esc(c['basis'])}</p>"
            if c.get("fix"):
                detalle += f"<p class='fix'><strong>Cómo corregir:</strong> {_esc(c['fix'])}</p>"
        filas.append(
            f"<tr><td><span class='badge {cls_c}'>{txt_c}</span></td><td class='mono'>{_esc(c.get('code'))}</td>"
            f"<td><strong>{_esc(c.get('name'))}</strong><div class='meta'>{_esc(CAPAS.get(c.get('source'), c.get('source')))}</div>{detalle}</td>"
            f"<td class='num mono'>{_esc(_conteo(c))}</td></tr>"
        )

    ficha = [f"Esquema <strong>{_esc(rep.get('schema') or 'desconocido')}</strong>"]
    if rep.get("authoring"):
        ficha.append(f"exportado con {_esc(rep['authoring'])}")
    if rep.get("elements"):
        ficha.append(f"{rep['elements']} elementos")
    ficha.append(f"{ok_cnt}/{len(checks)} reglas cumplidas")
    huella = f"<p class='meta mono'>SHA-256 {_esc(rep['sha256'])}</p>" if rep.get("sha256") else ""

    return (
        f"<article class='card {clase}'><div class='card-cab'><div><h3 class='mono'>{_esc(rep.get('file'))}</h3>"
        f"<p class='meta'>{' · '.join(ficha)}</p>{huella}</div><span class='badge {clase} grande'>{veredicto}</span></div>"
        f"<table><thead><tr><th>Estado</th><th>Código</th><th>Regla y observaciones</th><th class='num'>Elementos</th></tr></thead>"
        f"<tbody>{''.join(filas)}</tbody></table></article>"
    )


def _seccion_comparacion(comparacion: dict | None) -> str:
    if not comparacion:
        return ""
    filas = "".join(
        f"<tr><td class='mono'>{_esc(x['file'])}"
        + (f"<br><span class='meta'>antes: {_esc(x['file_previo'])}</span>" if x.get("file_previo") not in (None, x["file"]) else "")
        + f"</td><td><strong>{_esc(x['cambio'])}</strong></td><td class='num'>{x['cerradas']}</td>"
        f"<td class='num'>{x['persistentes']}</td><td class='num'>{x['nuevas']}</td></tr>"
        for x in comparacion["por_archivo"]
    )
    aviso = "" if comparacion.get("mismo_ids", True) else (
        "<p class='meta'><strong>Atención:</strong> la revisión anterior se auditó con otro IDS; parte de las diferencias viene de las reglas, no del modelo.</p>"
    )
    return (
        "<section class='bloque'><h2>Comparación con la revisión anterior</h2>"
        f"<p class='meta'>Revisión anterior: {_esc(comparacion['previo_generado'])} · IDS <code>{_esc(comparacion['previo_ids'])}</code></p>{aviso}"
        "<div class='kpis'>"
        f"<div class='kpi ok'><span>Observaciones cerradas</span><strong>{len(comparacion['cerradas'])}</strong></div>"
        f"<div class='kpi aviso'><span>Persistentes</span><strong>{len(comparacion['persistentes'])}</strong></div>"
        f"<div class='kpi mal'><span>Nuevas</span><strong>{len(comparacion['nuevas'])}</strong></div></div>"
        "<table><thead><tr><th>Archivo</th><th>Evolución</th><th class='num'>Cerradas</th><th class='num'>Persistentes</th><th class='num'>Nuevas</th></tr></thead>"
        f"<tbody>{filas}</tbody></table></section>"
    )


def _seccion_entrega(entrega: dict | None) -> str:
    if not entrega:
        return ""

    def filas(lista: list[dict], clase: str, estado: str) -> str:
        return "".join(
            f"<tr><td><span class='badge {clase}'>{estado}</span></td><td class='mono'>{_esc(e['contenedor'])}</td>"
            f"<td>{_esc(e.get('titulo'))}</td><td>{_esc(e.get('formato'))}</td><td>{_esc(e.get('responsable'))}</td></tr>"
            for e in lista
        )

    extra = "".join(
        f"<tr><td><span class='badge aviso'>NO PREVISTO</span></td><td class='mono'>{_esc(a)}</td><td colspan='3'>No está programado para este hito</td></tr>"
        for a in entrega["fuera_del_hito"]
    )
    return (
        f"<section class='bloque'><h2>Entrega del hito {_esc(entrega['hito'])} según el MIDP</h2>"
        f"<p class='meta'>Modelos IFC recibidos: <strong>{len(entrega['recibidos'])} de {entrega['programados']}</strong>. "
        "Los demás formatos se listan para revisión manual.</p>"
        "<table><thead><tr><th>Estado</th><th>Contenedor</th><th>Entregable</th><th>Formato</th><th>Responsable</th></tr></thead><tbody>"
        + filas(entrega["faltantes"], "mal", "FALTA")
        + filas(entrega["recibidos"], "ok", "RECIBIDO")
        + extra
        + filas(entrega["revision_manual"], "neutro", "REVISIÓN MANUAL")
        + "</tbody></table></section>"
    )


def _seccion_manual(pendientes: list[dict], revisor: str | None = None) -> str:
    """Requisitos sin regla automática: pendientes o, en un acta de conformidad, verificados por `revisor`."""
    if not pendientes:
        return ""
    filas = "".join(
        f"<tr><td class='mono'>{_esc(p['code'])}</td><td><strong>{_esc(p['name'])}</strong><div class='meta'>{_esc(p['trace'])}</div></td><td>{_esc(p['criterion'])}</td></tr>"
        for p in pendientes
    )
    titulo, nota = (
        ("Requisitos verificados por una persona", f"{_esc(revisor)} declara haberlos verificado: ninguna regla automática los cubre.")
        if revisor
        else ("Requisitos que debe revisar una persona", "Ninguna regla automática los cubre: un modelo aprobado todavía los tiene pendientes.")
    )
    return (
        f"<section class='bloque'><h2>{titulo}</h2><p class='meta'>{nota}</p>"
        f"<table><thead><tr><th>Código</th><th>Requisito</th><th>Criterio de aceptación</th></tr></thead><tbody>{filas}</tbody></table></section>"
    )


def _meta_lote(payload: dict) -> str:
    return (
        f"IDS aplicado: <code class='mono'>{_esc(payload.get('ids'))}</code> · "
        f"Fecha: <span class='mono'>{_esc(payload.get('generated_at'))}</span>"
    )


def informe_html(payload: dict, titulo: str | None = None, comparacion: dict | None = None) -> str:
    """Informe técnico autocontenido, con estilos de impresión A4."""
    reports = payload.get("reports", [])
    total = len(reports)
    aprobados = sum(1 for r in reports if r.get("verdict") == "PASS")
    pct = round((aprobados / total) * 100) if total else 0
    observaciones = sum(len(c.get("issues", [])) for r in reports for c in r.get("checks", []))
    evolucion = _evolucion(comparacion)

    resumen = "".join(
        f"<tr><td class='mono'><strong>{_esc(r.get('file'))}</strong></td><td class='mono'>{_esc(r.get('schema') or 'desconocido')}</td>"
        f"<td class='num mono'>{sum(1 for c in r['checks'] if c['passed'])}/{len(r['checks'])}</td>"
        f"<td class='num mono'>{sum(len(c.get('issues', [])) for c in r['checks'])}</td>"
        f"<td><span class='badge {'ok' if r.get('verdict') == 'PASS' else 'mal'}'>{'APROBADO' if r.get('verdict') == 'PASS' else 'RECHAZADO'}</span></td></tr>"
        for r in reports
    )
    cuerpo = f"""<section class="kpis">
    <div class="kpi"><span>Entregables auditados</span><strong>{total}</strong></div>
    <div class="kpi ok"><span>Aprobados</span><strong>{aprobados} ({pct} %)</strong></div>
    <div class="kpi mal"><span>Rechazados</span><strong>{total - aprobados}</strong></div>
    <div class="kpi aviso"><span>Observaciones</span><strong>{observaciones}</strong></div>
  </section>
  {_seccion_comparacion(comparacion)}
  {_seccion_entrega(payload.get("delivery"))}
  <section class="bloque">
    <h2>Resumen por entregable</h2>
    <table>
      <thead><tr><th>Archivo</th><th>Esquema IFC</th><th class="num">Reglas cumplidas</th><th class="num">Observaciones</th><th>Veredicto</th></tr></thead>
      <tbody>{resumen}</tbody>
    </table>
  </section>
  {_seccion_manual(payload.get("manual_review", []))}
  <section class="bloque">
    <h2>Detalle técnico por archivo</h2>
    {''.join(_tarjeta(r, evolucion) for r in reports)}
  </section>"""
    return _pagina(titulo or "Informe técnico de verificación de entregables BIM", _meta_lote(payload), cuerpo)


def acta_html(payload: dict, archivo: str, revisor: str, decision: str, fecha: str) -> str:
    """Acta de un solo entregable para que la firme la entidad: conformidad u observaciones."""
    rep = next(r for r in payload["reports"] if r["file"] == archivo)
    conforme = decision == "publicado"
    if conforme and rep["verdict"] != "PASS":
        raise ValueError("no se puede emitir conformidad sobre un entregable rechazado")
    titulo = "Acta de conformidad de entrega" if conforme else "Acta de observaciones a la entrega"
    resultado = (
        "La entidad autoriza el paso del contenedor al estado <strong>Publicado</strong>."
        if conforme
        else "La entidad devuelve el contenedor a <strong>Trabajo en progreso</strong> para que se levanten las observaciones."
    )
    cuerpo = f"""<section class="bloque">
    <table>
      <tr><th>Contenedor</th><td class="mono">{_esc(rep['file'])}</td></tr>
      <tr><th>Huella SHA-256</th><td class="mono">{_esc(rep.get('sha256'))}</td></tr>
      <tr><th>Fecha de la decisión</th><td>{_esc(fecha)}</td></tr>
      <tr><th>Revisor</th><td>{_esc(revisor)}</td></tr>
      <tr><th>Decisión</th><td>{resultado}</td></tr>
    </table>
    <p class="meta">La huella identifica exactamente la versión revisada: si el archivo cambia, la huella cambia.</p>
  </section>
  {_seccion_manual(payload.get("manual_review", []), revisor if conforme else None)}
  <section class="bloque"><h2>Resultado de la verificación</h2>{_tarjeta(rep, {})}</section>
  <div class="firma"><div>{_esc(revisor)}<br>Parte que designa</div><div>Parte designada principal</div></div>"""
    return _pagina(titulo, _meta_lote(payload), cuerpo)


def write_html_report(payload: dict, out_path: Path, titulo: str | None = None, comparacion: dict | None = None) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(informe_html(payload, titulo, comparacion), encoding="utf-8")


# ───────────────────────────── Excel ─────────────────────────────


def informe_excel(payload: dict, titulo: str | None = None, comparacion: dict | None = None) -> bytes:
    """Libro con Resumen, Observaciones, Detalle_Reglas y, si corresponde, Entrega_MIDP, Revision_Manual y Comparacion."""
    from functools import partial

    from openpyxl import Workbook
    from openpyxl.styles import Alignment, PatternFill
    from openpyxl.styles import Font as FuenteExcel
    from openpyxl.worksheet.properties import PageSetupProperties

    Font = partial(FuenteExcel, name="Calibri")  # Sin nombre, cada programa elige una tipografía distinta
    azul = PatternFill("solid", fgColor="173A5E")
    rellenos = {
        "ok": (PatternFill("solid", fgColor="DFF0E5"), Font(bold=True, color="196840")),
        "mal": (PatternFill("solid", fgColor="F6E1DC"), Font(bold=True, color="9E2F22")),
        "aviso": (PatternFill("solid", fgColor="F5EBD2"), Font(bold=True, color="7A4D00")),
        "neutro": (PatternFill("solid", fgColor="F1EFEA"), Font(color="4A5866")),
    }
    ajuste = Alignment(wrap_text=True, vertical="top")
    libro = Workbook()

    def agregar(ws, fila: list) -> None:
        """Añade la fila como datos: un nombre del modelo que empiece con '=' no debe ejecutarse como fórmula."""
        ws.append(fila)
        for celda in ws[ws.max_row]:
            if celda.data_type == "f":
                celda.data_type = "s"

    def hoja(nombre: str, cabecera: list[str], anchos: list[int], filas: list[list], estados: dict[int, str] | None = None, columna: int = 0):
        """Hoja con cabecera fija, filtro y, si se indica, una columna de estado coloreada."""
        ws = libro.create_sheet(nombre)
        ws.append(cabecera)
        for celda in ws[1]:
            celda.fill, celda.font = azul, Font(bold=True, color="FFFFFF")
            celda.alignment = Alignment(vertical="center")
        for n, fila in enumerate(filas):
            agregar(ws, fila)
            for celda in ws[ws.max_row]:
                celda.alignment = ajuste
            if estados and n in estados:
                relleno, fuente = rellenos[estados[n]]
                ws.cell(row=ws.max_row, column=columna).fill = relleno
                ws.cell(row=ws.max_row, column=columna).font = fuente
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions
        for indice, ancho in enumerate(anchos):
            ws.column_dimensions[chr(ord("A") + indice)].width = ancho
        return ws

    reports = payload.get("reports", [])
    evolucion = _evolucion(comparacion)
    aprobados = sum(1 for r in reports if r.get("verdict") == "PASS")

    # Resumen: lleva título y ficha del lote sobre la tabla
    ws = libro.active
    ws.title = "Resumen"
    ws["A1"] = titulo or "Informe técnico de verificación de entregables BIM"
    ws["A1"].font = Font(bold=True, size=13, color="173A5E")
    ws["A2"] = f"IDS: {payload.get('ids', '')}  |  Fecha: {payload.get('generated_at', '')}  |  Aprobados: {aprobados}/{len(reports)}"
    ws.append([])
    ws.append(["Archivo", "Esquema IFC", "Exportado con", "Elementos", "Reglas cumplidas", "Total reglas", "Observaciones", "Veredicto", "SHA-256"])
    for celda in ws[4]:
        celda.fill, celda.font = azul, Font(bold=True, color="FFFFFF")
    for r in reports:
        ok = r.get("verdict") == "PASS"
        agregar(ws, [
            r.get("file"), r.get("schema") or "desconocido", r.get("authoring") or "-", r.get("elements", 0),
            sum(1 for c in r["checks"] if c["passed"]), len(r["checks"]),
            sum(len(c.get("issues", [])) for c in r["checks"]), "APROBADO" if ok else "RECHAZADO", r.get("sha256"),
        ])
        celda = ws.cell(row=ws.max_row, column=8)
        celda.fill, celda.font = rellenos["ok" if ok else "mal"]
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = f"A4:I{ws.max_row}"
    for columna, ancho in zip("ABCDEFGHI", (36, 14, 30, 12, 17, 13, 15, 14, 68)):
        ws.column_dimensions[columna].width = ancho

    # Una fila por observación, lista para repartir correcciones
    hoja(
        "Observaciones",
        ["Archivo", "Código", "Regla", "Elemento", "Clase IFC", "Nivel", "Qué se observa", "Exigencia", "GlobalId", "Responde a", "Fuente", "Cómo corregir", "Evolución"],
        [32, 9, 28, 26, 20, 16, 46, 34, 25, 36, 36, 38, 14],
        [
            [
                r["file"], c["code"], c["name"], i.get("name") or "-", i.get("ifc_class") or "-", i.get("storey") or "-",
                i["message"], i.get("requirement"), i.get("guid") or "-", c.get("trace") or "", c.get("basis") or "", c.get("fix") or "",
                evolucion.get((r["file"], c["code"], i.get("guid"), i.get("requirement")), "-"),
            ]
            for r in reports for c in r["checks"] for i in c.get("issues", [])
        ],
    )

    reglas = [(r, c) for r in reports for c in r["checks"]]
    hoja(
        "Detalle_Reglas",
        ["Archivo", "Capa", "Código", "Regla", "Resultado", "Evaluados", "Con observación"],
        [34, 26, 10, 38, 13, 12, 17],
        [[r["file"], CAPAS.get(c["source"], c["source"]), c["code"], c["name"], _estado(c)[1], c.get("applicable", 0), c.get("failed", 0)] for r, c in reglas],
        {n: _estado(c)[0] for n, (_, c) in enumerate(reglas)},
        5,
    )

    if entrega := payload.get("delivery"):
        filas = (
            [("mal", "FALTA", e) for e in entrega["faltantes"]]
            + [("ok", "RECIBIDO", e) for e in entrega["recibidos"]]
            + [("aviso", "NO PREVISTO", {"contenedor": a}) for a in entrega["fuera_del_hito"]]
            + [("neutro", "REVISIÓN MANUAL", e) for e in entrega["revision_manual"]]
        )
        hoja(
            "Entrega_MIDP",
            ["Estado", "Contenedor", "Entregable", "Hito", "Formato", "Responsable"],
            [18, 34, 42, 10, 18, 28],
            [[estado, e["contenedor"], e.get("titulo", ""), e.get("hito", ""), e.get("formato", ""), e.get("responsable", "")] for _, estado, e in filas],
            {n: clase for n, (clase, _, _) in enumerate(filas)},
            1,
        )

    if manual := payload.get("manual_review"):
        hoja(
            "Revision_Manual",
            ["Código", "Requisito", "Criterio de aceptación", "Responde a", "Resultado", "Revisado por"],
            [10, 36, 60, 44, 16, 24],
            [[p["code"], p["name"], p["criterion"], p["trace"], "", ""] for p in manual],
        )

    if comparacion:
        grupos = [("ok", "CERRADA", o) for o in comparacion["cerradas"]]
        grupos += [("aviso", "PERSISTENTE", o) for o in comparacion["persistentes"]]
        grupos += [("mal", "NUEVA", o) for o in comparacion["nuevas"]]
        hoja(
            "Comparacion",
            ["Estado", "Archivo", "Código", "Regla", "Elemento", "GlobalId", "Observación"],
            [15, 34, 10, 32, 26, 25, 60],
            [[estado, o["file"], o["code"], o["rule"], o.get("name") or "-", o.get("guid") or "-", o["message"]] for _, estado, o in grupos],
            {n: clase for n, (clase, _, _) in enumerate(grupos)},
            1,
        )

    for ws in libro.worksheets:  # Al imprimir, cada hoja entra a lo ancho de un A4 horizontal
        ws.page_setup.orientation, ws.page_setup.paperSize = "landscape", ws.PAPERSIZE_A4
        ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
        ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)

    memoria = io.BytesIO()
    libro.save(memoria)
    return memoria.getvalue()


def write_excel_report(payload: dict, out_path: Path, titulo: str | None = None, comparacion: dict | None = None) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(informe_excel(payload, titulo, comparacion))
