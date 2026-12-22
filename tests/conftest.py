"""Piezas compartidas por las pruebas: reglas de cada proyecto y modelos con un cambio puntual."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import ifcopenshell
import pytest

from validator.audit import armar_reporte, audit_file
from validator.proyecto import Reglas, cargar_reglas

RAIZ = Path(__file__).resolve().parent.parent
LAB01 = RAIZ / "samples/LAB01-STZ-ZZ-01-M3-A-0001.ifc"
LAB01_CON_ERRORES = RAIZ / "samples/modelo_final_v2.ifc"
CSTM = RAIZ / "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0001.ifc"
CSTM_CON_ERRORES = RAIZ / "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0002.ifc"


def ejecutar(*args: str, **entorno: str) -> subprocess.CompletedProcess:
    """Corre un comando del repositorio y captura lo que imprime."""
    return subprocess.run(
        [sys.executable, *args],
        cwd=RAIZ, capture_output=True, encoding="utf-8", env={**os.environ, "PYTHONIOENCODING": "utf-8", **entorno},
    )


@pytest.fixture(scope="session")
def reglas_lab() -> Reglas:
    return cargar_reglas(RAIZ / "lab.toml", raiz=RAIZ)


@pytest.fixture(scope="session")
def reglas_cstm() -> Reglas:
    return cargar_reglas(RAIZ / "proyectos/CSTM.toml", raiz=RAIZ)


@pytest.fixture
def variante(tmp_path):
    """Guarda una copia de un modelo de muestra después de aplicarle `cambio(modelo)`."""

    def crear(cambio, origen: Path = LAB01, nombre: str | None = None) -> Path:
        modelo = ifcopenshell.open(str(origen))
        cambio(modelo)
        destino = tmp_path / (nombre or origen.name)
        modelo.write(str(destino))
        return destino

    return crear


def lote_de(rutas: list[Path], reglas: Reglas, hito: str | None = None) -> dict:
    return armar_reporte([audit_file(r, reglas) for r in rutas], reglas, "2026-12-22T10:00:00", hito)


def regla(reporte: dict, codigo: str) -> dict:
    return next(c for c in reporte["checks"] if c["code"] == codigo)


def fallas(reporte: dict) -> set[str]:
    """Códigos de las reglas que no se cumplen."""
    return {c["code"] for c in reporte["checks"] if not c["passed"]}
