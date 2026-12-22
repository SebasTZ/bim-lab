"""Consultas al modelo IFC que comparten las capas 2 y 3."""
from __future__ import annotations

import unicodedata
from typing import Iterable

import ifcopenshell
import ifcopenshell.util.element as elemento_util

from .models import Issue

# Por encima del nivel no tiene sentido decir "en qué nivel está"
_SIN_NIVEL = ("IfcProject", "IfcSite", "IfcBuilding", "IfcBuildingStorey")


def nivel_de(elemento: ifcopenshell.entity_instance) -> str | None:
    """Nombre del nivel que contiene al elemento, directo o a través de su ambiente o conjunto."""
    if any(elemento.is_a(clase) for clase in _SIN_NIVEL):
        return None
    actual = elemento
    for _ in range(12):  # Tope defensivo: un archivo mal formado podría tener ciclos
        actual = elemento_util.get_parent(actual)
        if actual is None:
            return None
        if actual.is_a("IfcBuildingStorey"):
            return actual.Name or actual.LongName or "Nivel sin nombre"
    return None


def observacion(elemento: ifcopenshell.entity_instance, mensaje: str, exigencia: str) -> Issue:
    """Issue atada a un elemento, con lo necesario para ubicarlo."""
    return Issue(
        message=mensaje,
        requirement=exigencia,
        guid=getattr(elemento, "GlobalId", None) or f"#{elemento.id()}",
        ifc_class=elemento.is_a(),
        name=getattr(elemento, "Name", None),
        storey=nivel_de(elemento),
    )


def elementos_de_clase(modelo: ifcopenshell.file, clases: str | Iterable[str]) -> list[ifcopenshell.entity_instance]:
    """Elementos de esas clases exactas, sin subclases: el mismo criterio que aplica IDS."""
    lista = [clases] if isinstance(clases, str) else list(clases)
    encontrados: list[ifcopenshell.entity_instance] = []
    for clase in lista:
        try:
            encontrados.extend(modelo.by_type(clase, include_subtypes=False))
        except RuntimeError:
            continue  # La clase no existe en este esquema IFC
    return sorted(encontrados, key=lambda e: e.id())


def nombre_de_clase(esquema: str, clase: str) -> str:
    """'IFCBUILDINGSTOREY' -> 'IfcBuildingStorey'. IDS escribe las clases en mayúsculas."""
    try:
        return ifcopenshell.ifcopenshell_wrapper.schema_by_name(esquema).declaration_by_name(clase).name()
    except RuntimeError:
        return clase


def normalizar(texto: str | None) -> str:
    """Compara nombres sin que importen tildes, mayúsculas ni espacios de más."""
    plano = unicodedata.normalize("NFD", texto or "")
    plano = "".join(c for c in plano if unicodedata.category(c) != "Mn")
    return " ".join(plano.casefold().split())
