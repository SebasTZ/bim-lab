"""Correcciones simuladas para el caso guiado con el dúplex de Revit.

En un proyecto real las observaciones se levantan en el software de autoría y se vuelve
a exportar. Aquí se aplican sobre el IFC para practicar el ciclo completo (auditar,
corregir, volver a auditar y comparar) sin necesidad de tener Revit.
"""
from __future__ import annotations

from pathlib import Path
from typing import Callable

import ifcopenshell

from .modelo import elementos_de_clase, nivel_de

_MUROS = ("IfcWall", "IfcWallStandardCase")


def _codigo_proyecto(modelo: ifcopenshell.file, codigo: str) -> int:
    for proyecto in modelo.by_type("IfcProject"):
        proyecto.Name = codigo
    return 1


def _numerar_muros(modelo: ifcopenshell.file, _: str) -> int:
    """Correlativo por nivel. Si dos muros quedan en el mismo nivel, respeta el orden del archivo."""
    alturas = {n.Name: n.Elevation or 0.0 for n in modelo.by_type("IfcBuildingStorey")}
    muros = sorted(elementos_de_clase(modelo, _MUROS), key=lambda m: (alturas.get(nivel_de(m), 0.0), m.id()))
    for n, muro in enumerate(muros, start=1):
        muro.Name = f"MUR-{n:03d}"
    return len(muros)


def _mismo_codigo(modelo: ifcopenshell.file, _: str) -> int:
    """El atajo que un IDS no detecta: cada nombre cumple el patrón, pero todos son iguales."""
    muros = elementos_de_clase(modelo, _MUROS)
    for muro in muros:
        muro.Name = "MUR-001"
    return len(muros)


CORRECCIONES: dict[str, Callable[[ifcopenshell.file, str], int]] = {
    "codigo_proyecto": _codigo_proyecto,
    "numerar_muros": _numerar_muros,
    "mismo_codigo": _mismo_codigo,
}


def corregir(origen: Path, destino: Path, elegidas: list[str], codigo: str) -> dict[str, int]:
    """Escribe en `destino` una copia corregida. Devuelve cuántos elementos cambió cada corrección."""
    modelo = ifcopenshell.open(str(origen))
    cambios = {clave: CORRECCIONES[clave](modelo, codigo) for clave in elegidas}
    modelo.write(str(destino))
    return cambios
