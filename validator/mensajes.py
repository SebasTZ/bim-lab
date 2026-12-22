"""Traduce a español claro lo que pide y lo que responde cada faceta de IDS.

ifctester devuelve los motivos en inglés. Aquí se arma el mensaje a partir de la
causa estructurada (`reason`), no del texto, para no depender de cómo lo redacte
cada versión de la librería.
"""
from __future__ import annotations

import ifcopenshell
from ifctester import facet as facetas

from .modelo import nombre_de_clase

_RELACIONES = {
    "IFCRELCONTAINEDINSPATIALSTRUCTURE": "contenido en",
    "IFCRELAGGREGATES": "parte de",
    "IFCRELASSIGNSTOGROUP": "asignado a",
    "IFCRELNESTS": "anidado en",
    "IFCRELVOIDSELEMENT IFCRELFILLSELEMENT": "alojado en",
}
_LIMITES = {
    "minInclusive": "≥ {}",
    "minExclusive": "> {}",
    "maxInclusive": "≤ {}",
    "maxExclusive": "< {}",
}


def _lista(valor) -> list:
    return list(valor) if isinstance(valor, (list, tuple)) else [valor]


def _numero(valor) -> str:
    """12.000000001 -> 12; 13.5 -> 13.5"""
    if isinstance(valor, bool):
        return "verdadero" if valor else "falso"
    if isinstance(valor, float):
        return f"{valor:.4f}".rstrip("0").rstrip(".")
    return str(valor)


def _condicion(valor) -> str:
    """Describe el valor exigido como dato: = 'LAB01', con el patrón MUR-[0-9]{3}, ≥ 13.5."""
    if isinstance(valor, facetas.Restriction):
        opciones = valor.options
        if "enumeration" in opciones:
            return "uno de: " + ", ".join(str(v) for v in _lista(opciones["enumeration"]))
        if "pattern" in opciones:
            return "con el patrón " + " y ".join(str(v) for v in _lista(opciones["pattern"]))
        rangos = [plantilla.format(opciones[k]) for k, plantilla in _LIMITES.items() if k in opciones]
        if rangos:
            return " y ".join(rangos)
        return "con la restricción " + ", ".join(f"{k} {v}" for k, v in opciones.items())
    return f"= '{valor}'"


def _debe(valor) -> str:
    """La misma condición, redactada como obligación."""
    condicion = _condicion(valor)
    if condicion.startswith("con el patrón "):
        return "debe seguir el patrón " + condicion.removeprefix("con el patrón ")
    if condicion.startswith("con la restricción "):
        return "debe cumplir " + condicion.removeprefix("con la restricción ")
    return "debe ser " + condicion.removeprefix("= ")


def _nombre(valor) -> str:
    """Nombre de atributo, propiedad o clase, que IDS también permite expresar como restricción."""
    if isinstance(valor, facetas.Restriction):
        if "enumeration" in valor.options:
            return " o ".join(str(v) for v in _lista(valor.options["enumeration"]))
        return _condicion(valor)
    return str(valor)


def exigencia(faceta: facetas.Facet, esquema: str) -> str:
    """Qué pide la regla, en una frase corta y estable entre revisiones."""
    if isinstance(faceta, facetas.Attribute):
        campo = _nombre(faceta.name)
        return f"{campo} {_condicion(faceta.value)}" if faceta.value else f"{campo} con valor"
    if isinstance(faceta, facetas.Property):
        campo = f"{_nombre(faceta.propertySet)}.{_nombre(faceta.baseName)}"
        return f"{campo} {_condicion(faceta.value)}" if faceta.value else f"{campo} con valor"
    if isinstance(faceta, facetas.PartOf):
        verbo = _RELACIONES.get(faceta.relation or "", "perteneciente a")
        return f"{verbo} un {nombre_de_clase(esquema, _nombre(faceta.name))}"
    if isinstance(faceta, facetas.Material):
        return f"material {_condicion(faceta.value)}" if faceta.value else "material asignado"
    if isinstance(faceta, facetas.Classification):
        return f"clasificación en {_nombre(faceta.system)}" if faceta.system else "clasificación asignada"
    if isinstance(faceta, facetas.Entity):
        return f"clase {nombre_de_clase(esquema, _nombre(faceta.name))}"
    return faceta.to_string("requirement")


def motivo(faceta: facetas.Facet, elemento: ifcopenshell.entity_instance, esquema: str, original: str) -> str:
    """Por qué este elemento no cumple. Si la causa no se reconoce, devuelve el texto original."""
    causa = faceta(elemento).reason or {}
    tipo, actual = causa.get("type"), causa.get("actual")

    if tipo == "PROHIBITED":
        return f"El IDS prohíbe: {exigencia(faceta, esquema)}"

    if isinstance(faceta, facetas.Attribute):
        campo = _nombre(faceta.name)
        if tipo == "NOVALUE":
            return f"No tiene el atributo {campo}"
        if tipo == "FALSEY":
            return f"El atributo {campo} está vacío"
        if tipo == "VALUE":
            return f"{campo} es '{_numero(actual)}'; {_debe(faceta.value)}"
        if tipo == "INVALID":
            return f"El IDS pide '{campo}', que no existe en {elemento.is_a()}"

    if isinstance(faceta, facetas.Property):
        conjunto, propiedad = _nombre(faceta.propertySet), _nombre(faceta.baseName)
        if tipo == "NOPSET":
            return f"Falta el conjunto {conjunto}, donde va {propiedad}"
        if tipo == "NOVALUE":
            return f"{conjunto} no trae {propiedad}, o está vacía"
        if tipo == "DATATYPE":
            return f"{conjunto}.{propiedad} es de tipo {actual}; se exige {causa.get('dataType')}"
        if tipo == "VALUE":
            valores = ", ".join(_numero(v) for v in _lista(actual))
            return f"{conjunto}.{propiedad} es {valores}; {_debe(faceta.value)}"

    if isinstance(faceta, facetas.PartOf):
        esperado = nombre_de_clase(esquema, _nombre(faceta.name))
        if tipo == "NOVALUE" or (tipo == "ENTITY" and not actual):
            return f"No está asignado a ningún {esperado}"
        if tipo == "ENTITY":
            encontrados = ", ".join(nombre_de_clase(esquema, str(a)) for a in _lista(actual))
            return f"Está asignado a {encontrados}, no a un {esperado}"

    if isinstance(faceta, facetas.Material) and tipo == "NOVALUE":
        return "No tiene material asignado"
    if isinstance(faceta, facetas.Classification) and tipo == "NOVALUE":
        return "No tiene clasificación asignada"

    return original
