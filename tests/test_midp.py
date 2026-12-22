"""MIDP: qué contenedores se esperan en cada hito y cuáles llegaron."""
from __future__ import annotations

import pytest

from conftest import CSTM, CSTM_CON_ERRORES, fallas, lote_de, regla
from validator.midp import buscar, cobertura, esquema_previsto


@pytest.mark.parametrize(
    "formato, esquema",
    [("IFC 4 + PDF", "IFC4"), (".IFC 2x3", "IFC2X3"), ("IFC4X3", "IFC4X3"), ("PDF + XLSX", None), ("", None), (None, None)],
)
def test_esquema_del_formato(formato, esquema):
    assert esquema_previsto(formato) == esquema


def test_el_codigo_se_busca_sin_extension_ni_mayusculas(reglas_cstm):
    assert buscar(reglas_cstm.midp, "cstm-cons-b01-zz-m3-a-0001.IFC")["hito"] == "H-03"


def test_un_contenedor_fuera_del_midp_se_observa(variante, reglas_cstm):
    ruta = variante(lambda m: None, CSTM, "CSTM-CONS-B02-ZZ-M3-A-9999.ifc")
    rep = lote_de([ruta], reglas_cstm)["reports"][0]
    assert fallas(rep) == {"N02"}
    assert "no figura en el MIDP" in regla(rep, "N02")["issues"][0]["message"]


def test_cobertura_del_hito(reglas_cstm):
    entrega = lote_de([CSTM, CSTM_CON_ERRORES], reglas_cstm, hito="H-03")["delivery"]
    assert [e["contenedor"] for e in entrega["recibidos"]] == [CSTM.stem]
    assert not entrega["faltantes"]
    assert entrega["fuera_del_hito"] == [CSTM_CON_ERRORES.name]  # Está previsto, pero para el H-04


def test_faltantes_del_hito(reglas_cstm):
    entrega = cobertura(reglas_cstm.midp, [], "H-04")
    assert entrega["programados"] == len(entrega["faltantes"]) > 1
    assert all("ifc" not in e["formato"].lower() for e in entrega["revision_manual"])


def test_un_contenedor_puede_entregarse_en_varios_hitos():
    midp = {"entregable": [{"contenedor": "X-1", "formato": "IFC4", "hitos": ["Anteproyecto", "Expediente"]}]}
    assert [cobertura(midp, ["X-1.ifc"], h)["programados"] for h in ("Anteproyecto", "Expediente", "Obra")] == [1, 1, 0]
