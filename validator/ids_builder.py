"""Núcleo compartido para generar y validar un archivo IDS 1.0 desde una matriz TOML.

Usado tanto por la CLI (`scripts/generar_ids.py`) como por la versión web
(`web/motor/motor_web.py` en Pyodide), de modo que CLI y navegador ejecuten
exactamente las mismas reglas de coherencia y generación XML/XSD.

Cada requisito de la matriz declara en `capa` quién lo verifica:
  ids         Se convierte en una regla del .ids (valor por defecto).
  coherencia  Lo evalúa validator/coherencia.py: IDS no puede expresarlo.
  manual      Lo revisa una persona: aparece como pendiente en el informe.
"""
from __future__ import annotations

import tempfile
import tomllib
from pathlib import Path

import ifcopenshell
from elementpath.regex import RegexError, translate_pattern
from ifctester import ids

from .coherencia import CONTROLES

TIPOS_EXIGENCIA = {"atributo", "propiedad", "pertenece_a"}
CLASES = {"DIDACTICO", "NORMATIVO", "PROPUESTA"}
CAPAS = {"ids", "coherencia", "manual"}
VERSIONES_IFC = ("IFC2X3", "IFC4", "IFC4X3_ADD2")  # Las que admite IDS 1.0
RELACIONES = {
    "IFCRELAGGREGATES",
    "IFCRELASSIGNSTOGROUP",
    "IFCRELCONTAINEDINSPATIALSTRUCTURE",
    "IFCRELNESTS",
    "IFCRELVOIDSELEMENT IFCRELFILLSELEMENT",
}


class MatrizInvalida(Exception):
    pass


def capa_de(req: dict) -> str:
    return req.get("capa", "ids")


def _es_numero(valor) -> bool:
    return isinstance(valor, (int, float)) and not isinstance(valor, bool)


def _clases_inexistentes(clases: str | list[str], versiones: list[str]) -> list[str]:
    """Clases que ninguna versión IFC de la matriz define. Con un nombre mal escrito la regla no aplicaría a nada."""
    def existe(clase: str) -> bool:
        for version in versiones:
            try:
                ifcopenshell.ifcopenshell_wrapper.schema_by_name(version).declaration_by_name(clase)
                return True
            except RuntimeError:
                continue
        return False

    return [c for c in ([clases] if isinstance(clases, str) else clases) if not existe(c)]


def _validar_exigencia(rid: str, ex: dict) -> list[str]:
    errores: list[str] = []
    tipo = ex.get("tipo")
    if tipo not in TIPOS_EXIGENCIA:
        return [f"{rid}: exigencia con tipo '{tipo}' no soportado ({', '.join(sorted(TIPOS_EXIGENCIA))})"]

    if tipo == "pertenece_a":
        if not ex.get("entidad"):
            errores.append(f"{rid}: 'pertenece_a' necesita 'entidad' (ej. IFCBUILDINGSTOREY)")
        if ex.get("relacion") and ex["relacion"] not in RELACIONES:
            errores.append(f"{rid}: relación '{ex['relacion']}' no existe en IDS 1.0")
        return errores

    if not ex.get("nombre"):
        errores.append(f"{rid}: toda exigencia debe declarar 'nombre'")
    if tipo == "propiedad" and not ex.get("pset"):
        errores.append(f"{rid}: la propiedad '{ex.get('nombre')}' necesita 'pset'")
    condiciones = [c for c in ("valor", "valores", "patron") if c in ex]
    if "minimo" in ex or "maximo" in ex:
        condiciones.append("minimo/maximo")
    if len(condiciones) > 1:
        errores.append(f"{rid}: '{ex.get('nombre')}' mezcla {' y '.join(condiciones)}; use una sola condición")
    errores += [f"{rid}: '{c}' de '{ex.get('nombre')}' debe ser un número" for c in ("minimo", "maximo") if c in ex and not _es_numero(ex[c])]
    if ex.get("patron"):
        try:
            translate_pattern(ex["patron"])
        except RegexError:
            errores.append(f"{rid}: el patrón '{ex['patron']}' está mal escrito (revise corchetes y paréntesis)")
    return errores


def _validar_programa(rid: str, req: dict) -> list[str]:
    errores: list[str] = []
    if req.get("area") and "." not in str(req["area"]):
        errores.append(f"{rid}: 'area' se escribe Conjunto.Propiedad (ej. Qto_SpaceBaseQuantities.NetFloorArea)")
    for numero, ambiente in enumerate(req.get("ambiente", []), start=1):
        if not ambiente.get("nombre"):
            errores.append(f"{rid}: el ambiente {numero} del programa no tiene nombre")
        for campo in ("cantidad", "area_min"):
            if campo in ambiente and not _es_numero(ambiente[campo]):
                errores.append(f"{rid}: '{campo}' de '{ambiente.get('nombre', numero)}' debe ser un número")
    return errores


def _validar_requisito(rid: str, req: dict, necesidades: set[str], versiones: list[str]) -> list[str]:
    errores: list[str] = []
    capa = capa_de(req)
    if capa not in CAPAS:
        return [f"{rid}: capa '{capa}' no válida ({', '.join(sorted(CAPAS))})"]

    obligatorios = ["nombre", "responde_a", "clase", "fuente"]
    obligatorios += {"ids": ["aplica_a", "exige"], "coherencia": ["control"], "manual": ["descripcion"]}[capa]
    errores += [f"{rid}: falta el campo '{c}'" for c in obligatorios if not req.get(c)]

    aplica = req.get("aplica_a")
    if aplica and not (isinstance(aplica, str) or all(isinstance(x, str) for x in aplica)):
        errores.append(f"{rid}: aplica_a debe ser una clase IFC o una lista de clases")
    elif aplica:
        errores += [f"{rid}: la clase '{c}' no existe en {' ni '.join(versiones)}" for c in _clases_inexistentes(aplica, versiones)]
    if req.get("responde_a") and str(req["responde_a"]) not in necesidades:
        errores.append(f"{rid}: responde_a '{req['responde_a']}' no existe en [[necesidad]]")
    if req.get("clase") and req["clase"] not in CLASES:
        errores.append(f"{rid}: clase '{req['clase']}' no válida ({', '.join(sorted(CLASES))})")

    if capa == "ids":
        # IDS 1.0 solo define obligatoria (1..n), opcional (0..n) y prohibida (0..0)
        if req.get("min_ocurrencias", 0) not in (0, 1):
            errores.append(f"{rid}: min_ocurrencias solo puede ser 0 o 1 en IDS 1.0")
        if req.get("max_ocurrencias", "unbounded") not in (0, "unbounded"):
            errores.append(f"{rid}: IDS 1.0 no admite max_ocurrencias = {req['max_ocurrencias']} (solo 0 o sin límite)")
        for ex in req.get("exige", []):
            errores += _validar_exigencia(rid, ex)
            if ex.get("tipo") == "pertenece_a" and ex.get("entidad"):
                errores += [f"{rid}: la clase '{c}' no existe en {' ni '.join(versiones)}" for c in _clases_inexistentes(ex["entidad"], versiones)]
    elif capa == "coherencia" and req.get("control"):
        if req["control"] not in CONTROLES:
            errores.append(f"{rid}: control '{req['control']}' no existe ({', '.join(sorted(CONTROLES))})")
        else:
            _, campos = CONTROLES[req["control"]]
            errores += [f"{rid}: el control '{req['control']}' necesita '{c}'" for c in campos if not req.get(c)]
            if req.get("minimo") and not _es_numero(req["minimo"]):
                errores.append(f"{rid}: 'minimo' debe ser un número, en metros")
            if req["control"] == "programa":
                errores += _validar_programa(rid, req)
    return errores


def validar_matriz(matriz: dict) -> None:
    """Comprueba la coherencia de la matriz antes de generar nada."""
    errores: list[str] = []
    for seccion in ("necesidad", "requisito"):
        if not isinstance(matriz.get(seccion, []), list):
            raise MatrizInvalida(f"  • Cada {seccion} se escribe entre dobles corchetes: [[{seccion}]]")

    versiones = list(VERSIONES_IFC)
    meta = matriz.get("meta")
    if not isinstance(meta, dict):
        errores.append("Falta la sección [meta]")
    else:
        for campo in ("proyecto", "titulo", "ifc_version", "clase"):
            if not meta.get(campo):
                errores.append(f"[meta]: falta el campo '{campo}'")
        declaradas = [meta["ifc_version"]] if isinstance(meta.get("ifc_version"), str) else list(meta.get("ifc_version", []))
        errores += [f"[meta]: ifc_version '{v}' no es de IDS 1.0 ({', '.join(VERSIONES_IFC)})" for v in declaradas if v not in VERSIONES_IFC]
        versiones = [v for v in declaradas if v in VERSIONES_IFC] or versiones

    necesidades_lista = matriz.get("necesidad", [])
    if not necesidades_lista:
        errores.append("Debe existir al menos una necesidad en [[necesidad]]")

    necesidades: set[str] = set()
    for posicion, nec in enumerate(necesidades_lista, start=1):
        nid = nec.get("id")
        if not nid:
            errores.append(f"Necesidad {posicion} ('{nec.get('pregunta', 'sin pregunta')}'): falta el campo 'id'")
            continue
        if nid in necesidades:
            errores.append(f"{nid}: id de necesidad duplicado")
        necesidades.add(nid)
        for campo in ("pregunta", "decision"):
            if not nec.get(campo):
                errores.append(f"{nid}: falta el campo '{campo}' en [[necesidad]]")

    requisitos_lista = matriz.get("requisito", [])
    if not requisitos_lista:
        errores.append("Debe existir al menos un requisito en [[requisito]]")

    vistos: set[str] = set()
    for posicion, req in enumerate(requisitos_lista, start=1):
        rid = req.get("id")
        if not rid:
            errores.append(f"Requisito {posicion} ('{req.get('nombre', 'sin nombre')}'): falta el campo 'id'")
            continue
        if rid in vistos:
            errores.append(f"{rid}: id duplicado")
        vistos.add(rid)
        errores += _validar_requisito(rid, req, necesidades, versiones)

    usadas = {str(r.get("responde_a")) for r in requisitos_lista}
    for sin_uso in sorted(necesidades - usadas):
        errores.append(f"{sin_uso}: necesidad sin ningún requisito que la responda")

    if errores:
        raise MatrizInvalida("\n".join(f"  • {e}" for e in errores))


def _restriccion(ex: dict):
    """Valor exacto, lista, patrón o rango, según lo que declare la exigencia."""
    if ex.get("patron"):
        return ids.Restriction(options={"pattern": ex["patron"]}, base="string")
    if ex.get("valores"):
        return ids.Restriction(options={"enumeration": [str(v) for v in ex["valores"]]}, base="string")
    limites = {}
    if "minimo" in ex:
        limites["minInclusive"] = str(ex["minimo"])
    if "maximo" in ex:
        limites["maxInclusive"] = str(ex["maximo"])
    if limites:
        return ids.Restriction(options=limites, base="double")
    return ex.get("valor")


def _facet(ex: dict):
    if ex["tipo"] == "pertenece_a":
        return ids.PartOf(name=ex["entidad"], relation=ex.get("relacion"), cardinality="required")
    if ex["tipo"] == "atributo":
        return ids.Attribute(name=ex["nombre"], value=_restriccion(ex), cardinality="required")
    return ids.Property(
        propertySet=ex["pset"],
        baseName=ex["nombre"],
        value=_restriccion(ex),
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
        if capa_de(req) != "ids":
            continue
        nec = necesidades[req["responde_a"]]
        spec = ids.Specification(
            # ifctester 0.9 no conserva `identifier` al leer: el código va al inicio del nombre
            name=f"{req['id']} - {req['nombre']}",
            identifier=req["id"],
            ifcVersion=meta["ifc_version"],
            minOccurs=req.get("min_ocurrencias", 0),
            maxOccurs=req.get("max_ocurrencias", "unbounded"),
            # La descripción lleva la trazabilidad: el reporte la muestra en cada FAIL
            description=(
                f"{req.get('descripcion', req['nombre'])} | Responde a {nec['id']}: {nec['pregunta']} "
                f"| Fuente: {req['fuente']} ({req['clase']})"
            ),
            instructions=req.get("instrucciones"),
        )
        spec.applicability.append(_entidad(req["aplica_a"]))
        for ex in req["exige"]:
            spec.requirements.append(_facet(ex))
        documento.specifications.append(spec)

    if not documento.specifications:
        raise MatrizInvalida(
            "  • Ningún requisito se puede verificar con IDS todavía: "
            "asigne al menos a uno su clase IFC y lo que debe exigir"
        )
    return documento


def esta_al_dia(archivo: Path, matriz: dict) -> bool:
    """¿El .ids es el que produce la matriz? Falso si se editó a mano o si la matriz cambió y no se regeneró."""
    actual = archivo.read_text(encoding="utf-8") if archivo.exists() else ""
    return actual.replace("\r\n", "\n") == construir_ids(matriz).to_string().replace("\r\n", "\n")


def pendientes_manuales(matriz: dict | None) -> list[dict]:
    """Requisitos que ninguna regla automática cubre. El informe los lista para que nadie los dé por hechos."""
    if not matriz:
        return []
    necesidades = {n["id"]: n["pregunta"] for n in matriz.get("necesidad", [])}
    return [
        {
            "code": r["id"],
            "name": r["nombre"],
            "criterion": r["descripcion"],
            "trace": f"Responde a {r['responde_a']}: {necesidades.get(r['responde_a'], '')}",
        }
        for r in matriz.get("requisito", [])
        if capa_de(r) == "manual"
    ]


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

    por_capa = {capa: sum(capa_de(r) == capa for r in matriz["requisito"]) for capa in sorted(CAPAS)}
    return {
        "proyecto": matriz["meta"]["proyecto"],
        "titulo": matriz["meta"]["titulo"],
        "salida": matriz["meta"].get("salida", f"ids/{matriz['meta']['proyecto']}-requisitos.ids"),
        "reglas": por_capa["ids"],
        "por_capa": por_capa,
        "necesidades": len(matriz["necesidad"]),
        "xsd_valido": xsd_valido,
        "xml": xml_ids,
    }
