"""Informes: HTML, Excel, acta y BCF llevan las mismas observaciones que el JSON."""
from __future__ import annotations

import base64
import io
import json
import struct
import zipfile
import zlib
from pathlib import Path
from xml.etree import ElementTree as ET

import ifcopenshell
import pytest
from openpyxl import load_workbook

from conftest import CSTM, CSTM_CON_ERRORES, LAB01, LAB01_CON_ERRORES, RAIZ, lote_de
from validator.bcf import generar_bcf
from validator.comparacion import comparar
from validator.reporters import acta_html, informe_excel, informe_html

XSD_BCF = RAIZ / "externos/bcf-2.1"


@pytest.fixture(scope="module")
def lote(reglas_cstm) -> dict:
    return lote_de([CSTM, CSTM_CON_ERRORES], reglas_cstm, hito="H-03")


def observaciones(lote: dict) -> list[dict]:
    return [i for r in lote["reports"] for c in r["checks"] for i in c["issues"]]


# ───────────── HTML ─────────────


def test_el_html_lista_cada_observacion(lote):
    html = informe_html(lote)
    for o in observaciones(lote):
        assert o["message"].replace("'", "&#x27;") in html
        assert not o["guid"] or o["guid"] in html
    assert "Requisitos que debe revisar una persona" in html
    assert "Entrega del hito H-03 según el MIDP" in html


def test_un_nombre_con_html_no_se_ejecuta(variante, reglas_lab):
    def cambio(m):
        m.by_type("IfcWall")[0].Name = "<script>alert(1)</script>"

    html = informe_html(lote_de([variante(cambio)], reglas_lab))
    assert "<script>" not in html and "&lt;script&gt;" in html


def test_acta(lote):
    conforme = acta_html(lote, CSTM.name, "Ing. Revisora", "publicado", "2026-12-22")
    assert "Acta de conformidad" in conforme and lote["reports"][0]["sha256"] in conforme
    assert "Ing. Revisora declara haberlos verificado" in conforme
    observada = acta_html(lote, CSTM_CON_ERRORES.name, "Ing. Revisora", "devuelto", "2026-12-22")
    assert "Acta de observaciones" in observada and "todavía los tiene pendientes" in observada
    with pytest.raises(ValueError, match="entregable rechazado"):
        acta_html(lote, CSTM_CON_ERRORES.name, "Ing. Revisora", "publicado", "2026-12-22")


# ───────────── Excel ─────────────


def abrir(contenido: bytes):
    return load_workbook(io.BytesIO(contenido))


def test_el_excel_lleva_una_fila_por_observacion(lote, reglas_cstm):
    libro = abrir(informe_excel(lote, comparacion=comparar(lote, lote_de([CSTM_CON_ERRORES], reglas_cstm))))
    assert libro.sheetnames == ["Resumen", "Observaciones", "Detalle_Reglas", "Entrega_MIDP", "Revision_Manual", "Comparacion"]
    filas = list(libro["Observaciones"].iter_rows(min_row=2, values_only=True))
    assert len(filas) == len(observaciones(lote))
    assert {f[-1] for f in filas} == {"PERSISTENTE"}


def test_un_nombre_que_empieza_con_igual_no_es_una_formula(variante, reglas_lab):
    def cambio(m):
        m.by_type("IfcWall")[0].Name = '=HYPERLINK("http://x","clic")'

    hoja = abrir(informe_excel(lote_de([variante(cambio)], reglas_lab)))["Observaciones"]
    celda = next(c for c in hoja["D"] if str(c.value).startswith("="))
    assert celda.data_type == "s"


# ───────────── BCF ─────────────


def _png(ancho: int = 2, alto: int = 2) -> str:
    def bloque(tipo: bytes, datos: bytes) -> bytes:
        return struct.pack(">I", len(datos)) + tipo + datos + struct.pack(">I", zlib.crc32(tipo + datos))

    crudo = b"".join(b"\0" + b"\xff\0\0" * ancho for _ in range(alto))
    return base64.b64encode(
        b"\x89PNG\r\n\x1a\n" + bloque(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 2, 0, 0, 0))
        + bloque(b"IDAT", zlib.compress(crudo)) + bloque(b"IEND", b"")
    ).decode()


VISTAS = {
    f"{CSTM_CON_ERRORES.name}|R11": {
        "captura": _png(),
        "camara": {"posicion": [1, 2, 3], "direccion": [0, 1, 0], "arriba": [0, 0, 1], "campo": 75},
    }
}


def leer(contenido: bytes) -> dict[str, bytes]:
    with zipfile.ZipFile(io.BytesIO(contenido)) as z:
        return {n: z.read(n) for n in z.namelist()}


def test_bcf_una_incidencia_por_regla_incumplida(lote):
    archivos = leer(generar_bcf(lote, vistas=VISTAS))
    temas = [ET.fromstring(v).find("Topic") for k, v in archivos.items() if k.endswith("markup.bcf")]
    esperadas = [c["code"] for r in lote["reports"] for c in r["checks"] if not c["passed"]]
    assert [t.findtext("Title").split(" ")[0] for t in temas] == esperadas
    assert sum(k.endswith("snapshot.png") for k in archivos) == 1


def test_bcf_selecciona_elementos_que_existen_en_el_modelo(lote):
    modelo = ifcopenshell.open(str(CSTM_CON_ERRORES))
    for nombre, contenido in leer(generar_bcf(lote)).items():
        if nombre.endswith(".bcfv"):
            for componente in ET.fromstring(contenido).iter("Component"):
                assert modelo.by_guid(componente.get("IfcGuid"))


def test_bcf_conserva_los_guid_al_reexportar(lote):
    """Así el programa BIM actualiza la incidencia en lugar de duplicarla."""
    otra_fecha = json.loads(json.dumps(lote)) | {"generated_at": "2027-01-15T09:00:00"}
    assert leer(generar_bcf(lote)).keys() == leer(generar_bcf(otra_fecha)).keys()


@pytest.mark.skipif(not XSD_BCF.exists(), reason="Faltan los esquemas: python scripts/descargar_modelos.py")
def test_bcf_cumple_los_esquemas_oficiales(lote, reglas_lab):
    import xmlschema

    esquemas = {
        "markup.bcf": xmlschema.XMLSchema(str(XSD_BCF / "markup.xsd")),
        ".bcfv": xmlschema.XMLSchema(str(XSD_BCF / "visinfo.xsd")),
        "bcf.version": xmlschema.XMLSchema(str(XSD_BCF / "version.xsd")),
    }
    revisados = 0
    # LAB01 incluye N01, una incidencia sin elementos
    for contenido in (generar_bcf(lote, vistas=VISTAS), generar_bcf(lote_de([LAB01, LAB01_CON_ERRORES], reglas_lab))):
        for nombre, datos in leer(contenido).items():
            for sufijo, esquema in esquemas.items():
                if nombre.endswith(sufijo):
                    esquema.validate(ET.fromstring(datos))
                    revisados += 1
    assert revisados > 20


def test_bcf_lo_abre_la_libreria_de_referencia(lote, tmp_path: Path):
    bcfxml = pytest.importorskip("bcf.v2.bcfxml")
    ruta = tmp_path / "observaciones.bcfzip"
    ruta.write_bytes(generar_bcf(lote, vistas=VISTAS))
    with bcfxml.BcfXml.load(ruta) as leido:
        titulos = sorted(t.topic.title for t in leido.topics.values())
    assert len(titulos) == 8 and titulos[-1] == "R12 · Muros exteriores y portantes identificados (1 elemento)"
