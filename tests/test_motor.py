"""Las tres capas del validador: qué debe rechazar y con qué mensaje."""
from __future__ import annotations

import json
import shutil

import ifcopenshell
import ifcopenshell.guid
import pytest

from conftest import CSTM, CSTM_CON_ERRORES, LAB01, LAB01_CON_ERRORES, RAIZ, fallas, lote_de, regla
from validator.models import MAX_DETAILS
from validator.proyecto import cargar_reglas


def auditar(ruta, reglas) -> dict:
    return lote_de([ruta], reglas)["reports"][0]


# ───────────── Modelos de muestra ─────────────


ESPERADO = json.loads((RAIZ / "tests/esperado.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("config", [c for c in ESPERADO if c.endswith(".toml")])
def test_modelos_de_muestra(config):
    reglas = cargar_reglas(RAIZ / config, raiz=RAIZ)
    muestras = {r.name: r for r in (RAIZ / "samples").rglob("*.ifc")}
    for archivo, codigos in ESPERADO[config].items():
        rep = auditar(muestras[archivo], reglas)
        assert (rep["verdict"], sorted(fallas(rep))) == ("FAIL" if codigos else "PASS", codigos), archivo


# ───────────── Casos que antes se aprobaban por error ─────────────


def test_rechaza_el_codigo_de_otro_proyecto(variante, reglas_lab):
    def cambio(m):
        m.by_type("IfcProject")[0].Name = "XYZ99"

    rep = auditar(variante(cambio), reglas_lab)
    assert fallas(rep) == {"R01"}
    assert regla(rep, "R01")["issues"][0]["message"] == "Name es 'XYZ99'; debe ser 'LAB01'"


def test_rechaza_un_muro_sin_nivel(variante, reglas_lab):
    def cambio(m):
        relacion = m.by_type("IfcRelContainedInSpatialStructure")[0]
        relacion.RelatedElements = [e for e in relacion.RelatedElements if e.Name != "MUR-002"]

    rep = auditar(variante(cambio), reglas_lab)
    assert fallas(rep) == {"R06"}
    issue = regla(rep, "R06")["issues"][0]
    assert (issue["name"], issue["storey"]) == ("MUR-002", None)
    assert issue["message"] == "No está asignado a ningún IfcBuildingStorey"


def test_rechaza_codigos_de_muro_repetidos(variante, reglas_lab):
    def cambio(m):
        for muro in m.by_type("IfcWall"):
            muro.Name = "MUR-001"

    rep = auditar(variante(cambio), reglas_lab)
    assert fallas(rep) == {"R07"}
    assert len(regla(rep, "R07")["issues"]) == 4


def test_guarda_todas_las_observaciones_con_su_elemento(variante, reglas_lab):
    def cambio(m):
        base = m.by_type("IfcWall")[0]
        nuevos = []
        for _ in range(30):
            copia = m.create_entity("IfcWall", GlobalId=ifcopenshell.guid.new(), Name="Muro básico")
            copia.ObjectPlacement, copia.Representation = base.ObjectPlacement, base.Representation
            nuevos.append(copia)
        relacion = m.by_type("IfcRelContainedInSpatialStructure")[0]
        relacion.RelatedElements = [*relacion.RelatedElements, *nuevos]

    r03 = regla(auditar(variante(cambio), reglas_lab), "R03")
    assert r03["failed"] == 30
    assert len({i["guid"] for i in r03["issues"]}) == 30
    # En pantalla solo se muestran las primeras
    assert len(r03["details"]) == MAX_DETAILS + 1
    assert r03["details"][-1] == "... y 20 observación(es) más"


# ───────────── Capa 1: contenedor ─────────────


@pytest.mark.parametrize(
    "nombre, exigencia",
    [
        ("modelo_final.ifc", "número de campos"),
        ("LAB02-STZ-ZZ-01-M3-A-0001.ifc", "campo proyecto"),
        ("LAB01-STZ-ZZ-01-M3-A-1.ifc", "campo numero"),
        ("LAB01-STZ-ZZ-01-M3-A-0001.ifczip", "extensión .ifc"),
    ],
)
def test_nomenclatura(tmp_path, reglas_lab, nombre, exigencia):
    ruta = tmp_path / nombre
    shutil.copy(LAB01, ruta)
    n01 = regla(auditar(ruta, reglas_lab), "N01")
    assert [i["requirement"] for i in n01["issues"]] == [exigencia]


@pytest.mark.parametrize(
    "contenido, texto",
    [
        (LAB01.read_bytes()[:-400], "cortado"),
        (b"", "cortado"),
        (b"esto no es un IFC\nEND-ISO-10303-21;", "No se pudo leer"),
    ],
)
def test_archivo_danado_se_reporta_y_no_detiene_el_lote(tmp_path, reglas_lab, contenido, texto):
    malo = tmp_path / LAB01.name
    malo.write_bytes(contenido)
    primero, segundo = lote_de([malo, LAB01], reglas_lab)["reports"]
    assert fallas(primero) == {"E01"}
    assert texto in regla(primero, "E01")["issues"][0]["message"]
    assert segundo["verdict"] == "PASS"


def test_guid_repetido(variante, reglas_lab):
    def cambio(m):
        a, b = m.by_type("IfcWall")[:2]
        b.GlobalId = a.GlobalId

    assert "E02" in fallas(auditar(variante(cambio), reglas_lab))


# ───────────── Capa 2: contenido ─────────────


def test_exige_al_menos_un_nivel(variante, reglas_lab):
    def cambio(m):
        for nivel in m.by_type("IfcBuildingStorey"):
            m.remove(nivel)

    r02 = regla(auditar(variante(cambio), reglas_lab), "R02")
    assert not r02["passed"]
    assert "al menos 1" in r02["issues"][0]["message"]


def test_un_esquema_distinto_al_exigido_no_aprueba(tmp_path, reglas_cstm):
    """La matriz CSTM pide IFC4: un IFC2X3 no puede aprobar porque 'ninguna regla le aplicó'."""
    m = ifcopenshell.file(schema="IFC2X3")
    m.create_entity("IfcProject", GlobalId=ifcopenshell.guid.new(), Name="CSTM")
    ruta = tmp_path / CSTM.name
    m.write(str(ruta))
    rep = auditar(ruta, reglas_cstm)
    assert regla(rep, "R01")["issues"][0]["message"] == "El modelo es IFC2X3, pero la regla exige IFC4"
    assert "N02" in fallas(rep)


def test_regla_sin_elementos_no_se_presenta_como_cumplida(variante, reglas_cstm):
    def cambio(m):
        for clase in ("IfcFurniture", "IfcElectricAppliance"):
            for equipo in m.by_type(clase):
                m.remove(equipo)

    r10 = regla(auditar(variante(cambio, CSTM), reglas_cstm), "R10")
    assert r10["passed"] and r10["not_applicable"]


def test_los_mensajes_estan_en_espanol(reglas_lab, reglas_cstm):
    """Si ifctester cambia un motivo que no sabemos traducir, el informe saldría en inglés."""
    ingles = (" the ", " is ", " not ", " does ", " was ")
    for ruta, reglas in ((LAB01_CON_ERRORES, reglas_lab), (CSTM_CON_ERRORES, reglas_cstm)):
        for check in auditar(ruta, reglas)["checks"]:
            for issue in check["issues"]:
                assert not any(p in f" {issue['message'].lower()} " for p in ingles), issue["message"]


# ───────────── Capa 3: coherencia ─────────────


@pytest.mark.parametrize("ancho_mm, cumple", [(900.0, False), (999.0, False), (1000.0, True)])
def test_el_ancho_de_puerta_se_convierte_a_metros(variante, reglas_cstm, ancho_mm, cumple):
    """El atributo IFC viene en la unidad del archivo: 900 en milímetros no es mayor que 1.00."""

    def cambio(m):
        unidad = next(u for u in m.by_type("IfcSIUnit") if u.UnitType == "LENGTHUNIT")
        unidad.Prefix = "MILLI"
        for puerta in m.by_type("IfcDoor"):
            puerta.OverallWidth = ancho_mm

    assert regla(auditar(variante(cambio, CSTM), reglas_cstm), "R11")["passed"] is cumple


def test_programa_arquitectonico_ignora_tildes_y_mayusculas(variante, reglas_cstm):
    def cambio(m):
        for ambiente in m.by_type("IfcSpace"):
            ambiente.LongName = ambiente.LongName.upper().replace("Í", "I").replace("Ó", "O")

    assert regla(auditar(variante(cambio, CSTM), reglas_cstm), "R05")["passed"]


def test_programa_arquitectonico_dice_que_falta(reglas_cstm):
    mensajes = [i["message"] for i in regla(auditar(CSTM_CON_ERRORES, reglas_cstm), "R05")["issues"]]
    assert mensajes == [
        "Consultorio de psicología: el programa pide 1 y el modelo trae 0",
        "Tiene 7.68 m²; el programa pide 9.00 m² para 'Triaje'",
    ]


# ───────────── Datos del reporte ─────────────


def test_el_reporte_identifica_la_version_revisada(reglas_lab):
    rep = auditar(LAB01, reglas_lab)
    assert len(rep["sha256"]) == 64
    assert len(rep["project_guid"]) == 22
    assert rep["elements"] == 7  # 4 muros, losa, puerta y ventana; los vanos no cuentan


def test_cada_regla_cita_su_fuente(reglas_cstm):
    r11 = regla(auditar(CSTM_CON_ERRORES, reglas_cstm), "R11")
    assert r11["basis"].startswith("Fuente: RNE, Norma Técnica A.120") and r11["basis"].endswith("(NORMATIVO)")
    assert r11["trace"].startswith("Responde a PIR-06")


def test_las_observaciones_salen_siempre_en_el_mismo_orden(variante, reglas_cstm):
    """Dos auditorías del mismo archivo deben dar el mismo informe."""

    def cambio(m):
        for n, muro in enumerate(m.by_type("IfcWall")):
            muro.IsDefinedBy[0].RelatedObjects = [m.by_type("IfcSlab")[0]] if n % 2 else [muro]

    ruta = variante(cambio, CSTM)
    nombres = [i["name"] for i in regla(auditar(ruta, reglas_cstm), "R12")["issues"]]
    assert nombres and nombres == sorted(nombres)
