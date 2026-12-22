"""Importación de los formatos del Plan BIM Perú."""
from __future__ import annotations

import subprocess
import sys
import tomllib

import pytest
from openpyxl import Workbook

import formatos_mef
from conftest import RAIZ
from validator.ids_builder import pendientes_manuales, validar_matriz
from validator.mef import FormatoNoReconocido, a_toml, leer_matriz, leer_midp
from validator.midp import cobertura, esquema_previsto

FILAS = [
    {
        "codigo": (736611, "PA", "A1", "ZZ", "M3", "A", "00"),  # Código de ejemplo del instructivo
        "titulo": "Modelo de arquitectura",
        "formato": ".IFC 2x3",
        "entregas": {
            "Hito 1: Anteproyecto": {"Parte Responsable": "Arquitecto", "LOD": "LOD 200", "LOI": "LOI 1", "Plazo de entrega": "45 días"},
            "Hito 2: Expediente técnico": {"Parte Responsable": "Arquitecto", "LOD": "LOD 350", "Plazo de entrega": "120 días"},
        },
    },
    {
        "codigo": (736611, "PA", "ZZ", "ZZ", "MD", "ISI", "01"),
        "titulo": "Memoria descriptiva de seguridad",
        "formato": "PDF",
        "entregas": {"Hito 1: Anteproyecto": {"Parte Responsable": "Arquitecto"}, "Hito 2: Expediente técnico": {"Plazo de entrega": "120 días"}},
    },
]


def test_midp_con_encabezados_combinados():
    midp = leer_midp(formatos_mef.midp(FILAS))
    modelo, memoria = midp["entregable"]
    assert modelo["contenedor"] == "736611-PA-A1-ZZ-M3-A-00"
    assert modelo["hitos"] == ["Hito 1: Anteproyecto", "Hito 2: Expediente técnico"]
    assert modelo["loin"] == "LOD 200 / LOI 1; LOD 350"
    assert esquema_previsto(modelo["formato"]) == "IFC2X3"
    # Tener responsable en un hito no significa que se entregue en ese hito
    assert memoria["hito"] == "Hito 2: Expediente técnico"
    assert midp["avisos"] == []


def test_el_midp_importado_sirve_para_controlar_la_entrega():
    midp = tomllib.loads(a_toml(leer_midp(formatos_mef.midp(FILAS)), "Prueba"))
    entrega = cobertura(midp, ["736611-PA-A1-ZZ-M3-A-00.ifc"], "Hito 2: Expediente técnico")
    assert (entrega["programados"], len(entrega["faltantes"]), len(entrega["revision_manual"])) == (1, 0, 1)


def test_midp_avisa_de_codigos_incompletos_y_repetidos():
    incompleta = {**FILAS[1], "codigo": (736611, "PA", "ZZ", None, "MD", "ISI", "01")}
    avisos = leer_midp(formatos_mef.midp([FILAS[0], FILAS[0], incompleta]))["avisos"]
    assert "ya figura en la fila 7" in avisos[0]
    assert "no declara nivel" in avisos[1]


def test_pir_se_importa_como_borrador_manual():
    pir = formatos_mef.pir([
        ("Anteproyecto", "Áreas de los ambientes", "Modelo de arquitectura", "Cumplen el programa arquitectónico"),
        ("Expediente técnico", "Tipo de muro\n(exterior o portante)", "Modelo de arquitectura", "Todos los muros lo declaran"),
    ])
    matriz = tomllib.loads(a_toml(leer_matriz(pir), "Borrador"))
    validar_matriz(matriz)
    assert matriz["meta"]["proyecto"] == "2550234"
    assert matriz["meta"]["titulo"].startswith("Creación del centro de salud")
    assert [p["name"] for p in pendientes_manuales(matriz)] == ["Áreas de los ambientes", "Tipo de muro"]
    assert matriz["necesidad"][1]["hito"] == "Expediente técnico"


def test_eir_toma_los_requisitos_de_calidad():
    matriz = leer_matriz(formatos_mef.eir([("Nomenclatura", "Según el convenio"), ("Interferencias", "Sin interferencias duras")]))
    validar_matriz(matriz)
    assert [r["descripcion"] for r in matriz["requisito"]] == ["Según el convenio", "Sin interferencias duras"]
    assert matriz["entregables_por_hito"] == [{"hito": "Anteproyecto", "entregables": "Modelo de arquitectura", "plazo": "45 días"}]


@pytest.mark.parametrize("leer", [leer_midp, leer_matriz])
def test_un_excel_cualquiera_se_rechaza(leer):
    libro = Workbook()
    libro.active.append(["Partida", "Metrado", "Costo"])
    with pytest.raises(FormatoNoReconocido, match="no se encontró la tabla"):
        leer(formatos_mef._bytes(libro))
    with pytest.raises(FormatoNoReconocido, match="no es un libro de Excel"):
        leer(b"%PDF-1.7")


def test_la_cli_escribe_un_toml_que_el_validador_acepta(tmp_path):
    excel, salida = tmp_path / "formato-08.xlsx", tmp_path / "midp.toml"
    excel.write_bytes(formatos_mef.midp(FILAS))
    fin = subprocess.run(
        [sys.executable, "scripts/importar_mef.py", "midp", str(excel), "--salida", str(salida)], cwd=RAIZ, capture_output=True, text=True
    )
    assert fin.returncode == 0, fin.stderr
    assert len(tomllib.loads(salida.read_text(encoding="utf-8"))["entregable"]) == 2
