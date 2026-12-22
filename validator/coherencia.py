"""Capa 3 — Reglas de coherencia: lo que IDS no puede evaluar.

IDS revisa cada elemento por separado. Hay preguntas que exigen mirar el conjunto
(¿se repite un código?, ¿están todos los ambientes del programa?) o convertir
unidades de un atributo. Esas se resuelven aquí, en Python.

Las reglas siguen siendo datos: se declaran en la misma matriz de requisitos con
`capa = "coherencia"` y uno de los controles de CONTROLES. El generador de IDS las omite.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Callable

import ifcopenshell
import ifcopenshell.util.element as elemento_util
import ifcopenshell.util.unit as unidad_util

from .modelo import elementos_de_clase, normalizar, observacion
from .models import CheckResult, Issue

# (elementos evaluados, elementos que fallan, observaciones)
Resultado = tuple[int, int, list[Issue]]


def _valor_unico(modelo: ifcopenshell.file, req: dict) -> Resultado:
    """Ningún valor de `atributo` puede repetirse entre los elementos."""
    atributo = req["atributo"]
    por_valor: dict[str, list] = defaultdict(list)
    for elemento in elementos_de_clase(modelo, req["aplica_a"]):
        if valor := getattr(elemento, atributo, None):
            por_valor[str(valor)].append(elemento)

    issues: list[Issue] = []
    for valor, repetidos in por_valor.items():
        if len(repetidos) < 2:
            continue
        otros = len(repetidos) - 1
        texto = f"El código '{valor}' se repite: también lo usa{'n' if otros > 1 else ''} {otros} elemento{'s' if otros > 1 else ''} más"
        issues.extend(observacion(e, texto, f"{atributo} sin repetir") for e in repetidos)
    return sum(len(v) for v in por_valor.values()), len(issues), issues


def _medida_minima(modelo: ifcopenshell.file, req: dict) -> Resultado:
    """El atributo, convertido a metros, debe alcanzar `minimo`.

    IDS compara los atributos en la unidad en que vengan (mm, m, pies), sin convertir.
    """
    atributo, minimo = req["atributo"], float(req["minimo"])
    escala = unidad_util.calculate_unit_scale(modelo)
    pedido = f"{atributo} ≥ {minimo:.2f} m"

    issues: list[Issue] = []
    elementos = elementos_de_clase(modelo, req["aplica_a"])
    for elemento in elementos:
        valor = getattr(elemento, atributo, None)
        if valor is None:
            issues.append(observacion(elemento, f"No declara {atributo}: no se puede comprobar el mínimo", pedido))
        elif valor * escala < minimo - 1e-6:
            issues.append(
                observacion(elemento, f"{atributo} es {valor * escala:.2f} m; el mínimo es {minimo:.2f} m", pedido)
            )
    return len(elementos), len(issues), issues


def _programa(modelo: ifcopenshell.file, req: dict) -> Resultado:
    """El modelo debe traer todos los ambientes del programa, en cantidad y área."""
    atributo = req["atributo"]
    conjunto, propiedad = req["area"].split(".", 1)
    por_nombre: dict[str, list] = defaultdict(list)
    for espacio in elementos_de_clase(modelo, req["aplica_a"]):
        por_nombre[normalizar(getattr(espacio, atributo, None))].append(espacio)

    issues: list[Issue] = []
    con_falla = 0
    for ambiente in req["ambiente"]:
        nombre, cantidad = ambiente["nombre"], int(ambiente.get("cantidad", 1))
        encontrados = por_nombre.get(normalizar(nombre), [])
        propias: list[Issue] = []

        if len(encontrados) < cantidad:
            propias.append(
                Issue(
                    f"{nombre}: el programa pide {cantidad} y el modelo trae {len(encontrados)}",
                    requirement=f"cantidad de '{nombre}'",
                )
            )
        if area_min := ambiente.get("area_min"):
            for espacio in encontrados:
                area = (elemento_util.get_pset(espacio, conjunto) or {}).get(propiedad)
                # Si no declara el área, lo observa la regla IDS que la exige: no se duplica aquí
                if area is not None and area < area_min - 1e-6:
                    propias.append(
                        observacion(
                            espacio,
                            f"Tiene {area:.2f} m²; el programa pide {area_min:.2f} m² para '{nombre}'",
                            f"área de '{nombre}' ≥ {area_min:.2f} m²",
                        )
                    )
        con_falla += bool(propias)
        issues.extend(propias)
    return len(req["ambiente"]), con_falla, issues


# control -> (función, campos que la matriz debe declarar)
CONTROLES: dict[str, tuple[Callable[[ifcopenshell.file, dict], Resultado], tuple[str, ...]]] = {
    "valor_unico": (_valor_unico, ("aplica_a", "atributo")),
    "medida_minima": (_medida_minima, ("aplica_a", "atributo", "minimo")),
    "programa": (_programa, ("aplica_a", "atributo", "area", "ambiente")),
}


def check_coherencia(modelo: ifcopenshell.file, matriz: dict) -> list[CheckResult]:
    """Ejecuta los requisitos de la matriz marcados con capa = "coherencia"."""
    necesidades = {n["id"]: n for n in matriz.get("necesidad", [])}
    resultados: list[CheckResult] = []
    for req in matriz.get("requisito", []):
        if req.get("capa") != "coherencia":
            continue
        funcion, _ = CONTROLES[req["control"]]
        aplicables, fallidos, issues = funcion(modelo, req)
        necesidad = necesidades[req["responde_a"]]
        resultados.append(
            CheckResult(
                code=req["id"],
                name=req["nombre"],
                passed=not issues,
                source="coherencia",
                applicable=aplicables,
                failed=fallidos,
                issues=issues,
                trace=f"Responde a {necesidad['id']}: {necesidad['pregunta']}",
                basis=f"Fuente: {req['fuente']} ({req['clase']})",
                fix=req.get("instrucciones"),
            )
        )
    return resultados


def check_guids(modelo: ifcopenshell.file) -> CheckResult:
    """Los GlobalId deben ser únicos: con ellos se sigue cada observación entre revisiones."""
    por_guid: dict[str, list] = defaultdict(list)
    for elemento in modelo.by_type("IfcRoot"):
        por_guid[elemento.GlobalId].append(elemento)
    issues = [
        observacion(e, f"El GlobalId se repite en {len(repetidos)} elementos", "GlobalId único")
        for repetidos in por_guid.values()
        if len(repetidos) > 1
        for e in repetidos
    ]
    return CheckResult(
        code="E02",
        name="Identificadores (GlobalId) únicos",
        passed=not issues,
        source="contenedor",
        applicable=len(por_guid),
        failed=len(issues),
        issues=issues,
        fix="Vuelva a exportar el modelo. Suele ocurrir al copiar elementos fuera del software de autoría.",
    )
