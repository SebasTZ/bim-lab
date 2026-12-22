"""Comparación entre revisiones: cierra observaciones, no reglas."""
from __future__ import annotations

import pytest

from conftest import CSTM, CSTM_CON_ERRORES, LAB01, LAB01_CON_ERRORES, lote_de
from validator.comparacion import comparar


def conteo(c: dict) -> tuple[int, int, int]:
    return len(c["cerradas"]), len(c["persistentes"]), len(c["nuevas"])


def _sin_nombre(desde: int):
    def cambio(m):
        for n, muro in enumerate(m.by_type("IfcWall")):
            muro.Name = f"Muro {n}" if n >= desde else f"MUR-{n + 1:03d}"

    return cambio


def test_corregir_parte_de_los_muros_cierra_solo_esos(variante, reglas_cstm, reglas_lab):
    antes = lote_de([variante(_sin_nombre(0), CSTM)], reglas_lab)
    despues = lote_de([variante(_sin_nombre(5), CSTM)], reglas_lab)
    c = comparar(despues, antes)
    muros = [o for o in c["persistentes"] if o["code"] == "R03"]
    assert (len([o for o in c["cerradas"] if o["code"] == "R03"]), len(muros), len(c["nuevas"])) == (5, 11, 0)
    assert c["por_archivo"][0]["cambio"] == "SIN CAMBIO"


def test_subsanado_y_regresion(reglas_lab, variante):
    def romper(m):
        m.by_type("IfcProject")[0].Name = "XYZ99"

    bien, mal = lote_de([LAB01], reglas_lab), lote_de([variante(romper)], reglas_lab)
    assert (comparar(bien, mal)["por_archivo"][0]["cambio"], conteo(comparar(bien, mal))) == ("SUBSANADO", (1, 0, 0))
    assert (comparar(mal, bien)["por_archivo"][0]["cambio"], conteo(comparar(mal, bien))) == ("REGRESION", (0, 0, 1))


def test_reconoce_un_archivo_renombrado(reglas_lab, variante):
    """El consultor corrige el nombre del archivo: la observación N01 se cierra, no aparece un modelo nuevo."""
    antes = lote_de([LAB01_CON_ERRORES], reglas_lab)
    renombrado = variante(lambda m: None, LAB01_CON_ERRORES, "LAB01-STZ-ZZ-01-M3-A-0002.ifc")
    c = comparar(lote_de([renombrado], reglas_lab), antes)
    archivo = c["por_archivo"][0]
    assert archivo["file_previo"] == "modelo_final_v2.ifc"
    assert [o["code"] for o in c["cerradas"]] == ["N01"] and not c["nuevas"]


def test_lo_que_no_se_volvio_a_entregar_no_cierra_nada(reglas_cstm):
    antes = lote_de([CSTM, CSTM_CON_ERRORES], reglas_cstm)
    c = comparar(lote_de([CSTM], reglas_cstm), antes)
    assert conteo(c) == (0, 0, 0)
    assert [(a["file"], a["cambio"]) for a in c["por_archivo"]] == [
        (CSTM.name, "SIN CAMBIO"),
        (CSTM_CON_ERRORES.name, "NO ENTREGADO"),
    ]


def test_avisa_si_cambio_el_ids(reglas_lab, reglas_cstm):
    assert not comparar(lote_de([LAB01], reglas_lab), lote_de([LAB01], reglas_cstm))["mismo_ids"]


def test_rechaza_un_reporte_del_formato_anterior(reglas_lab):
    with pytest.raises(ValueError, match="versión anterior del validador"):
        comparar(lote_de([LAB01], reglas_lab), {"generated_at": "2026-11-06", "reports": []})
