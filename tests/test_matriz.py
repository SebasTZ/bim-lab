"""La matriz de requisitos es la fuente maestra: sus errores se detectan antes de generar el IDS."""
from __future__ import annotations

import copy
import shutil
import subprocess
import sys
import tomllib

import ifcopenshell
import pytest
from ifctester import ids

from conftest import RAIZ
from validator.ids_builder import MatrizInvalida, construir_ids, generar_ids_desde_toml, pendientes_manuales, validar_matriz
from validator.proyecto import ConfiguracionInvalida, cargar_reglas

MATRICES = sorted((RAIZ / "requisitos").glob("*-requisitos.toml"))
CSTM = tomllib.loads((RAIZ / "requisitos/CSTM-requisitos.toml").read_text(encoding="utf-8"))


@pytest.mark.parametrize("ruta", MATRICES, ids=lambda r: r.stem)
def test_el_ids_versionado_esta_al_dia(ruta):
    fin = subprocess.run(
        [sys.executable, "scripts/generar_ids.py", str(ruta.relative_to(RAIZ)), "--check"], cwd=RAIZ, capture_output=True, text=True
    )
    assert fin.returncode == 0, fin.stdout + fin.stderr


@pytest.mark.skipif(not ifcopenshell.version.startswith("0.9"), reason="Los modelos se generan con la versión de requirements.txt")
def test_los_modelos_de_muestra_estan_al_dia():
    fin = subprocess.run([sys.executable, "scripts/make_samples.py", "--check"], cwd=RAIZ, capture_output=True, text=True)
    assert fin.returncode == 0, fin.stdout + fin.stderr


@pytest.mark.parametrize("ruta", MATRICES, ids=lambda r: r.stem)
def test_el_ids_generado_es_valido_y_solo_lleva_su_capa(ruta):
    r = generar_ids_desde_toml(ruta.read_text(encoding="utf-8"))
    assert r["xsd_valido"]
    assert len(ids.from_string(r["xml"]).specifications) == r["reglas"] == r["por_capa"]["ids"]


def _requisito(matriz: dict, rid: str) -> dict:
    return next(r for r in matriz["requisito"] if r["id"] == rid)


@pytest.mark.parametrize(
    "cambio, texto",
    [
        (lambda m: _requisito(m, "R01").update(responde_a="PIR-99"), "R01: responde_a 'PIR-99' no existe"),
        (lambda m: _requisito(m, "R01").update(clase="OFICIAL"), "R01: clase 'OFICIAL' no válida"),
        (lambda m: _requisito(m, "R01").pop("fuente"), "R01: falta el campo 'fuente'"),
        (lambda m: _requisito(m, "R01").update(max_ocurrencias=1), "IDS 1.0 no admite max_ocurrencias = 1"),
        (lambda m: _requisito(m, "R01").update(min_ocurrencias=2), "min_ocurrencias solo puede ser 0 o 1"),
        (lambda m: _requisito(m, "R01")["exige"][0].update(patron="CST."), "mezcla valor y patron"),
        (lambda m: _requisito(m, "R07")["exige"][0].update(relacion="IFCRELINVENTADA"), "no existe en IDS 1.0"),
        (lambda m: _requisito(m, "R04").update(control="contar"), "control 'contar' no existe"),
        (lambda m: _requisito(m, "R11").pop("minimo"), "el control 'medida_minima' necesita 'minimo'"),
        (lambda m: _requisito(m, "R13").update(capa="robot"), "capa 'robot' no válida"),
        (lambda m: _requisito(m, "R02").update(id="R01"), "R01: id duplicado"),
        (lambda m: _requisito(m, "R02").pop("id"), "Requisito 2 ('Ambientes identificados'): falta el campo 'id'"),
        (lambda m: _requisito(m, "R02").update(aplica_a="IFCAMBIENTE"), "R02: la clase 'IFCAMBIENTE' no existe en IFC4"),
        (lambda m: _requisito(m, "R07")["exige"][0].update(entidad="IFCPISO"), "R07: la clase 'IFCPISO' no existe en IFC4"),
        (lambda m: _requisito(m, "R01").update(exige=[{"tipo": "atributo", "nombre": "Name", "patron": "CSTM-[0-9"}]), "el patrón 'CSTM-[0-9' está mal escrito"),
        (lambda m: _requisito(m, "R11").update(minimo="un metro"), "R11: 'minimo' debe ser un número"),
        (lambda m: _requisito(m, "R05")["ambiente"][0].pop("nombre"), "R05: el ambiente 1 del programa no tiene nombre"),
        (lambda m: _requisito(m, "R05").update(area="AreaUtil"), "R05: 'area' se escribe Conjunto.Propiedad"),
        (lambda m: m["meta"].update(ifc_version=["IFC 4"]), "ifc_version 'IFC 4' no es de IDS 1.0"),
        (lambda m: m.update(requisito=m["requisito"][0]), "Cada requisito se escribe entre dobles corchetes"),
        (lambda m: m["necesidad"].append({"id": "PIR-50", "pregunta": "¿?", "decision": "-"}), "PIR-50: necesidad sin ningún requisito"),
    ],
)
def test_detecta_errores_en_la_matriz(cambio, texto):
    matriz = copy.deepcopy(CSTM)
    cambio(matriz)
    with pytest.raises(MatrizInvalida) as error:
        validar_matriz(matriz)
    assert texto in str(error.value)


@pytest.fixture
def copia(tmp_path):
    """Proyecto CSTM en otra carpeta, para poder dañarlo."""
    for carpeta in ("proyectos", "requisitos", "ids"):
        shutil.copytree(RAIZ / carpeta, tmp_path / carpeta)
    return tmp_path


@pytest.mark.parametrize(
    "archivo, antes, despues, texto",
    [
        ("requisitos/CSTM-requisitos.toml", 'nombre          = "Ambientes identificados"', 'nombre          = "Ambientes con código"', "no coincide con su matriz"),
        ("ids/CSTM-requisitos-minimos.ids", "CE-", "XX-", "no coincide con su matriz"),
        ("requisitos/CSTM-midp.toml", 'contenedor  = "CSTM-CONS-B01-ZZ-M3-A-0001"', "", "no declara su 'contenedor'"),
    ],
)
def test_no_audita_con_reglas_desactualizadas_o_incompletas(copia, archivo, antes, despues, texto):
    ruta = copia / archivo
    original = ruta.read_text(encoding="utf-8")
    assert antes in original
    ruta.write_text(original.replace(antes, despues), encoding="utf-8")
    with pytest.raises(ConfiguracionInvalida, match=texto):
        cargar_reglas(copia / "proyectos/CSTM.toml", raiz=copia)


def test_un_borrador_sin_reglas_automaticas_no_genera_un_ids_vacio():
    matriz = copy.deepcopy(CSTM)
    for r in matriz["requisito"]:
        r["capa"], r["descripcion"] = "manual", "Revisión de una persona"
    validar_matriz(matriz)
    with pytest.raises(MatrizInvalida, match="Ningún requisito se puede verificar con IDS"):
        construir_ids(matriz)


def test_lo_manual_queda_como_pendiente():
    assert [p["code"] for p in pendientes_manuales(CSTM)] == ["R13", "R14"]
