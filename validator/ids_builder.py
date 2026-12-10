"""Núcleo compartido para generar y validar un archivo IDS 1.0 desde una matriz TOML.

Usado tanto por la CLI (`scripts/generar_ids.py`) como por la versión web
(`web/motor/motor_web.py` en Pyodide), de modo que CLI y navegador ejecuten
exactamente las mismas reglas de coherencia y generación XML/XSD.
"""
from __future__ import annotations

import tempfile
import tomllib
from pathlib import Path

from ifctester import ids

TIPOS_EXIGENCIA = {"atributo", "propiedad"}
CLASES = {"DIDACTICO", "NORMATIVO", "PROPUESTA"}


class MatrizInvalida(Exception):
    pass


def validar_matriz(matriz: dict) -> None:
    """Comprueba la coherencia de la matriz antes de generar nada."""
    errores: list[str] = []
    meta = matriz.get("meta")
    if not isinstance(meta, dict):
        errores.append("Falta la sección [meta]")
    else:
        for campo in ("proyecto", "titulo", "ifc_version", "clase"):
            if not meta.get(campo):
                errores.append(f"[meta]: falta el campo '{campo}'")

    necesidades_lista = matriz.get("necesidad", [])
    if not necesidades_lista:
        errores.append("Debe existir al menos una necesidad en [[necesidad]]")

    necesidades: set[str] = set()
    for nec in necesidades_lista:
        nid = nec.get("id", "?")
        if nid in necesidades:
            errores.append(f"{nid}: id de necesidad duplicado")
        necesidades.add(nid)
        for campo in ("id", "pregunta", "decision"):
            if not nec.get(campo):
                errores.append(f"{nid}: falta el campo '{campo}' en [[necesidad]]")

    requisitos_lista = matriz.get("requisito", [])
    if not requisitos_lista:
        errores.append("Debe existir al menos un requisito en [[requisito]]")

    vistos: set[str] = set()
    for req in requisitos_lista:
        rid = req.get("id", "?")
        if rid in vistos:
            errores.append(f"{rid}: id duplicado")
        vistos.add(rid)
        for campo in ("nombre", "responde_a", "clase", "fuente", "aplica_a", "exige"):
            if not req.get(campo):
                errores.append(f"{rid}: falta el campo '{campo}'")
        aplica = req.get("aplica_a")
        if aplica and not (isinstance(aplica, str) or all(isinstance(x, str) for x in aplica)):
            errores.append(f"{rid}: aplica_a debe ser una clase IFC o una lista de clases")
        if req.get("responde_a") and req["responde_a"] not in necesidades:
            errores.append(f"{rid}: responde_a '{req['responde_a']}' no existe en [[necesidad]]")
        if req.get("clase") and req["clase"] not in CLASES:
            errores.append(f"{rid}: clase '{req['clase']}' no válida ({', '.join(sorted(CLASES))})")
        for ex in req.get("exige", []):
            if ex.get("tipo") not in TIPOS_EXIGENCIA:
                errores.append(f"{rid}: exigencia con tipo '{ex.get('tipo')}' no soportado")
            if not ex.get("nombre"):
                errores.append(f"{rid}: toda exigencia debe declarar 'nombre'")
            if ex.get("tipo") == "propiedad" and not ex.get("pset"):
                errores.append(f"{rid}: la propiedad '{ex.get('nombre')}' necesita 'pset'")

    usadas = {r.get("responde_a") for r in requisitos_lista}
    for sin_uso in sorted(necesidades - usadas):
        errores.append(f"{sin_uso}: necesidad sin ningún requisito que la responda")

    if errores:
        raise MatrizInvalida("\n".join(f"  • {e}" for e in errores))


def _facet(ex: dict):
    valor = None
    if ex.get("patron"):
        valor = ids.Restriction(options={"pattern": ex["patron"]}, base="string")
    elif "valor" in ex:
        valor = ex["valor"]

    if ex["tipo"] == "atributo":
        return ids.Attribute(name=ex["nombre"], value=valor, cardinality="required")
    return ids.Property(
        propertySet=ex["pset"],
        baseName=ex["nombre"],
        value=valor,
        dataType=ex.get("tipo_dato"),
        cardinality="required",
    )


def _entidad(aplica_a: str | list[str]) -> ids.Entity:
    """Una clase IFC, o varias como enumeración (IDS no incluye subclases por sí solo)."""
    if isinstance(aplica_a, str):
        return ids.Entity(name=aplica_a)
    if len(aplica_a) == 1:
        return ids.Entity(name=aplica_a[0])
    return ids.Entity(name=ids.Restriction(options={"enumeration": list(aplica_a)}, base="string"))


def construir_ids(matriz: dict) -> ids.Ids:
    meta = matriz["meta"]
    necesidades = {n["id"]: n for n in matriz["necesidad"]}

    documento = ids.Ids(
        title=meta["titulo"],
        version=meta.get("version"),
        description=(
            f"Generado desde la matriz de requisitos de {meta['proyecto']}. Clase: {meta['clase']}. "
            "No editar a mano: modificar la matriz y regenerar."
        ),
        author=meta.get("autor"),
        date=meta.get("fecha"),
        purpose=meta.get("proposito"),
        milestone=meta.get("hito"),
    )

    for req in matriz["requisito"]:
        nec = necesidades[req["responde_a"]]
        maximo = req.get("max_ocurrencias", "unbounded")
        spec = ids.Specification(
            # ifctester 0.9 no conserva `identifier` al leer: el código va al inicio del nombre
            name=f"{req['id']} - {req['nombre']}",
            identifier=req["id"],
            ifcVersion=meta["ifc_version"],
            minOccurs=req.get("min_ocurrencias", 0),
            maxOccurs=maximo,
            # La descripción lleva la trazabilidad: el reporte la muestra en cada FAIL
            description=(
                f"{req['descripcion']} | Responde a {nec['id']}: {nec['pregunta']} "
                f"| Fuente: {req['fuente']} ({req['clase']})"
            ),
            instructions=req.get("instrucciones"),
        )
        spec.applicability.append(_entidad(req["aplica_a"]))
        for ex in req["exige"]:
            spec.requirements.append(_facet(ex))
        documento.specifications.append(spec)

    return documento


def generar_ids_desde_toml(toml_texto: str, validar_xsd: bool = True) -> dict:
    """Parsea una matriz TOML, valida coherencia, genera el XML IDS 1.0 y valida contra XSD."""
    try:
        matriz = tomllib.loads(toml_texto)
    except tomllib.TOMLDecodeError as exc:
        raise MatrizInvalida(f"Error de sintaxis TOML: {exc}") from exc

    validar_matriz(matriz)
    xml_ids = construir_ids(matriz).to_string()

    xsd_valido = False
    if validar_xsd:
        with tempfile.NamedTemporaryFile("w", suffix=".ids", encoding="utf-8", delete=False) as tmp:
            tmp.write(xml_ids)
            tmp_path = Path(tmp.name)
        try:
            ids.open(str(tmp_path), validate=True)
            xsd_valido = True
        finally:
            tmp_path.unlink(missing_ok=True)

    return {
        "proyecto": matriz["meta"]["proyecto"],
        "titulo": matriz["meta"]["titulo"],
        "salida": matriz["meta"].get("salida", f"ids/{matriz['meta']['proyecto']}-requisitos.ids"),
        "reglas": len(matriz["requisito"]),
        "necesidades": len(matriz["necesidad"]),
        "xsd_valido": xsd_valido,
        "xml": xml_ids,
    }
