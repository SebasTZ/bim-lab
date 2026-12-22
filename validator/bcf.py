"""Exporta las observaciones a BCF 2.1, el formato abierto de incidencias de buildingSMART.

El .bcfzip se abre en Archicad, Solibri o BIMcollab, y en Revit o Navisworks con un
complemento. Cada regla incumplida es una incidencia que selecciona sus elementos.
"""
from __future__ import annotations

import base64
import io
import uuid
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from xml.etree import ElementTree as ET

# Espacio fijo para uuid5: la misma observación conserva su GUID al reexportar,
# y el programa que la importa la actualiza en vez de duplicarla.
_ESPACIO = uuid.UUID("6f0d3f0a-3b0e-5c39-9a53-0b1a1ab0b1a1")
_ROJO = "C0392B"
_MAX_LINEAS = 25  # Observaciones que se escriben en la descripción; la selección las lleva todas


def _guid(*partes: str) -> str:
    return str(uuid.uuid5(_ESPACIO, "|".join(partes)))


def _hijo(padre: ET.Element, etiqueta: str, texto: str | None = None, **atributos: str) -> ET.Element:
    nodo = ET.SubElement(padre, etiqueta, atributos)
    if texto is not None:
        nodo.text = texto
    return nodo


def _xml(raiz: ET.Element) -> bytes:
    ET.indent(raiz)
    return ET.tostring(raiz, encoding="utf-8", xml_declaration=True)


def _fecha_utc(texto: str | None) -> str:
    """xs:dateTime en UTC. Si el reporte no trae zona horaria, se asume la del equipo."""
    try:
        momento = datetime.fromisoformat(texto) if texto else datetime.now()
    except ValueError:
        momento = datetime.now()
    return momento.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _descripcion(chk: dict) -> str:
    issues = chk.get("issues", [])
    lineas = [chk[campo] for campo in ("trace", "basis") if chk.get(campo)]
    if chk.get("fix"):
        lineas.append(f"Cómo corregir: {chk['fix']}")
    lineas.append("")
    for i in issues[:_MAX_LINEAS]:
        if i.get("guid"):
            lugar = f" ({i['storey']})" if i.get("storey") else ""
            lineas.append(f"- {i.get('name') or i['guid']}{lugar}: {i['message']}")
        else:
            lineas.append(f"- {i['message']}")
    if len(issues) > _MAX_LINEAS:
        lineas.append(f"... y {len(issues) - _MAX_LINEAS} más. Todos quedan seleccionados en la vista.")
    return "\n".join(lineas).strip()


def _punto(padre: ET.Element, etiqueta: str, xyz: list[float]) -> None:
    nodo = _hijo(padre, etiqueta)
    for eje, valor in zip("XYZ", xyz):
        _hijo(nodo, eje, repr(float(valor)))


def _vista(guid_vista: str, guids: list[str], camara: dict | None) -> bytes:
    """Punto de vista: selecciona y pinta de rojo los elementos observados."""
    raiz = ET.Element("VisualizationInfo", Guid=guid_vista)
    if guids:
        componentes = _hijo(raiz, "Components")
        seleccion = _hijo(componentes, "Selection")
        for g in guids:
            _hijo(seleccion, "Component", IfcGuid=g)
        _hijo(componentes, "Visibility", DefaultVisibility="true")
        color = _hijo(_hijo(componentes, "Coloring"), "Color", Color=_ROJO)
        for g in guids:
            _hijo(color, "Component", IfcGuid=g)
    if camara:
        nodo = _hijo(raiz, "PerspectiveCamera")
        _punto(nodo, "CameraViewPoint", camara["posicion"])
        _punto(nodo, "CameraDirection", camara["direccion"])
        _punto(nodo, "CameraUpVector", camara["arriba"])
        # BCF 2.1 solo admite entre 45 y 60 grados
        _hijo(nodo, "FieldOfView", repr(min(60.0, max(45.0, float(camara.get("campo", 60))))))
    return _xml(raiz)


def _marcado(rep: dict, chk: dict, guid_tema: str, guid_vista: str, fecha: str, autor: str, indice: int, captura: bool) -> bytes:
    raiz = ET.Element("Markup")
    atributos = {"isExternal": "true"}
    if rep.get("project_guid"):
        atributos["IfcProject"] = rep["project_guid"]
    archivo = _hijo(_hijo(raiz, "Header"), "File", **atributos)
    _hijo(archivo, "Filename", rep["file"])
    _hijo(archivo, "Date", fecha)

    elementos = len({i["guid"] for i in chk["issues"] if i.get("guid")})
    cuantos = f" ({elementos} elemento{'s' if elementos != 1 else ''})" if elementos else ""
    tema = _hijo(raiz, "Topic", Guid=guid_tema, TopicType="Issue", TopicStatus="Open")
    _hijo(tema, "Title", f"{chk['code']} · {chk['name']}{cuantos}")
    _hijo(tema, "Index", str(indice))
    _hijo(tema, "Labels", chk["source"])
    _hijo(tema, "CreationDate", fecha)
    _hijo(tema, "CreationAuthor", autor)
    _hijo(tema, "Description", _descripcion(chk))

    vista = _hijo(raiz, "Viewpoints", Guid=guid_vista)
    _hijo(vista, "Viewpoint", "viewpoint.bcfv")
    if captura:
        _hijo(vista, "Snapshot", "snapshot.png")
    return _xml(raiz)


def generar_bcf(lote: dict, autor: str = "bim-lab", vistas: dict | None = None) -> bytes:
    """Devuelve el .bcfzip con una incidencia por cada regla incumplida de cada archivo.

    `vistas` es opcional y lo aporta el visor 3D de la web:
    {"archivo.ifc|R03": {"captura": "<png en base64>", "camara": {...}}}
    """
    vistas = vistas or {}
    fecha = _fecha_utc(lote.get("generated_at"))
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w", zipfile.ZIP_DEFLATED) as z:
        version = ET.Element("Version", VersionId="2.1")
        _hijo(version, "DetailedVersion", "2.1")
        z.writestr("bcf.version", _xml(version))

        indice = 0
        for rep in lote.get("reports", []):
            identidad = rep.get("project_guid") or rep["file"]
            for chk in rep.get("checks", []):
                if chk["passed"]:
                    continue
                guid_tema = _guid("tema", identidad, chk["code"])
                guid_vista = _guid("vista", identidad, chk["code"])
                extra = vistas.get(f"{rep['file']}|{chk['code']}", {})
                # '#123' identifica entidades sin GlobalId: BCF no las puede señalar
                guids = list(dict.fromkeys(
                    i["guid"] for i in chk["issues"] if i.get("guid") and len(i["guid"]) == 22
                ))
                z.writestr(
                    f"{guid_tema}/markup.bcf",
                    _marcado(rep, chk, guid_tema, guid_vista, fecha, autor, indice, bool(extra.get("captura"))),
                )
                z.writestr(f"{guid_tema}/viewpoint.bcfv", _vista(guid_vista, guids, extra.get("camara")))
                if extra.get("captura"):
                    z.writestr(f"{guid_tema}/snapshot.png", base64.b64decode(extra["captura"]))
                indice += 1
    return memoria.getvalue()


def write_bcf(lote: dict, out_path: Path, autor: str = "bim-lab") -> int:
    """Escribe el archivo y devuelve cuántas incidencias contiene."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(generar_bcf(lote, autor))
    return sum(not c["passed"] for r in lote.get("reports", []) for c in r.get("checks", []))
