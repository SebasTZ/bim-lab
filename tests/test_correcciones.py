"""Caso guiado: auditar, corregir, volver a auditar y comparar con un modelo exportado de Revit."""
from __future__ import annotations

import pytest

from conftest import RAIZ, fallas, lote_de, regla
from validator.comparacion import comparar
from validator.correcciones import corregir

DUPLEX = RAIZ / "externos/Duplex_A_20110907.ifc"
NOMBRE = "LAB01-BSI-ZZ-ZZ-M3-A-0001.ifc"

pytestmark = pytest.mark.skipif(not DUPLEX.exists(), reason="Falta el modelo: python scripts/descargar_modelos.py")


@pytest.fixture(scope="module")
def primera(reglas_lab) -> dict:
    return lote_de([DUPLEX], reglas_lab)


def test_el_duplex_original_se_rechaza(primera):
    rep = primera["reports"][0]
    assert fallas(rep) == {"N01", "R01", "R03"}
    assert len(regla(rep, "R03")["issues"]) == 57
    assert rep["authoring"] == "Autodesk Revit Architecture 2011"


def test_corregido_se_aprueba_y_cierra_todo(primera, reglas_lab, tmp_path):
    assert corregir(DUPLEX, tmp_path / NOMBRE, ["codigo_proyecto", "numerar_muros"], "LAB01") == {"codigo_proyecto": 1, "numerar_muros": 57}
    segunda = lote_de([tmp_path / NOMBRE], reglas_lab)
    c = comparar(segunda, primera)
    assert segunda["reports"][0]["verdict"] == "PASS"
    assert (len(c["cerradas"]), len(c["persistentes"]), len(c["nuevas"])) == (59, 0, 0)


def test_el_atajo_pasa_el_ids_pero_no_la_capa_3(reglas_lab, tmp_path):
    corregir(DUPLEX, tmp_path / NOMBRE, ["codigo_proyecto", "mismo_codigo"], "LAB01")
    rep = lote_de([tmp_path / NOMBRE], reglas_lab)["reports"][0]
    assert regla(rep, "R03")["passed"]
    assert fallas(rep) == {"R07"}
