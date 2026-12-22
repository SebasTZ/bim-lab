"""Puente entre la web y el paquete `validator`.

Corre dentro de Pyodide, en el navegador del usuario. No reimplementa nada: traduce
peticiones JSON a llamadas al mismo código Python que usa la CLI.
"""
from __future__ import annotations

import json
import tomllib
from datetime import datetime
from importlib.metadata import version
from pathlib import Path

import ifcopenshell
import ifctester

from validator.audit import armar_reporte, audit_file
from validator.bcf import generar_bcf
from validator.comparacion import comparar
from validator.correcciones import corregir as aplicar_correcciones
from validator.ids_builder import generar_ids_desde_toml
from validator.mef import a_toml, leer_matriz, leer_midp
from validator.midp import hitos_de
from validator.naming import check_filename
from validator.proyecto import Reglas, cargar_reglas
from validator.reporters import acta_html, informe_excel, informe_html

BASE = Path("/lab")


def _json(datos) -> str:
    return json.dumps(datos, ensure_ascii=False)


def _proyecto(ruta: Path) -> dict:
    """Ficha de un archivo de reglas (lab.toml, proyectos/*.toml) para armar el selector."""
    cfg = tomllib.loads(ruta.read_text(encoding="utf-8"))
    hitos: list[str] = []
    if archivo := cfg.get("midp", {}).get("archivo"):
        midp = tomllib.loads((BASE / archivo).read_text(encoding="utf-8"))
        hitos = sorted({h for e in midp["entregable"] for h in hitos_de(e)})
    muestras = sorted((BASE / cfg["muestras"]["carpeta"]).glob("*.ifc"))
    return {
        "config": str(ruta.relative_to(BASE)),
        "codigo": cfg["proyecto"]["codigo"],
        "nombre": cfg["proyecto"]["nombre"],
        "ids": cfg["ids"]["default"],
        "naming": cfg["naming"],
        "muestras": [str(m.relative_to(BASE)) for m in muestras],
        "hitos": hitos,
    }


def info() -> str:
    return _json(
        {
            # La compilación WASM reporta 0.0.0 en ifcopenshell.version; se toma de la rueda instalada
            "ifcopenshell": version("ifcopenshell") if ifcopenshell.version == "0.0.0" else ifcopenshell.version,
            "ifctester": ifctester.__version__,
            "ids": sorted(str(p.relative_to(BASE)) for p in (BASE / "ids").glob("*.ids")),
            "proyectos": [_proyecto(r) for r in (BASE / "lab.toml", *sorted((BASE / "proyectos").glob("*.toml")))],
        }
    )


def _reglas_de_matriz(texto: str, carpeta: Path) -> Reglas:
    """Reglas de una matriz que se está editando en la web (5.2): su IDS y su capa 3, sin archivo de proyecto."""
    generado = generar_ids_desde_toml(texto)
    ids = carpeta / Path(generado["salida"]).name
    ids.write_text(generado["xml"], encoding="utf-8")
    return Reglas(ids=ids, matriz=tomllib.loads(texto), codigo=generado["proyecto"])


def auditar(peticion: str) -> str:
    p = json.loads(peticion)
    if p.get("matriz"):
        reglas = _reglas_de_matriz(p["matriz"], Path(p["carpeta"]))
    else:
        reglas = cargar_reglas(
            BASE / p.get("config", "lab.toml"),
            raiz=BASE,
            ids=Path(p["ids"]) if p.get("ids") else None,
            revisar_nombre=p.get("revisar_nombre", True),
        )
    reports = [audit_file(Path(r), reglas) for r in p["rutas"]]
    lote = armar_reporte(reports, reglas, datetime.now().isoformat(timespec="seconds"), p.get("hito"))
    if p.get("previo"):
        lote["comparison"] = comparar(lote, p["previo"])
    return _json(lote)


def informe(peticion: str) -> str | bytes:
    """Los mismos informes que escriben --html, --excel y --bcf, más el acta de la entidad."""
    p = json.loads(peticion)
    lote, comparacion = p["lote"], p["lote"].get("comparison")
    if p["formato"] == "html":
        return informe_html(lote, comparacion=comparacion)
    if p["formato"] == "excel":
        return informe_excel(lote, comparacion=comparacion)
    if p["formato"] == "bcf":
        return generar_bcf(lote, vistas=p.get("vistas"))
    return acta_html(lote, p["archivo"], p["revisor"], p["decision"], p["fecha"])


def generar_ids(peticion: str) -> str:
    return _json(generar_ids_desde_toml(json.loads(peticion)["toml"], validar_xsd=True))


def verificar_nombre(peticion: str) -> str:
    p = json.loads(peticion)
    return _json(check_filename(Path(p["nombre"]), p["naming"]).to_dict())


def importar_mef(peticion: str) -> str:
    """Formatos oficiales del Plan BIM Perú: 'midp' (N° 08 y 09) o 'matriz' (N° 03 PIR y N° 04 EIR)."""
    p = json.loads(peticion)
    datos = (leer_midp if p["formato"] == "midp" else leer_matriz)(Path(p["ruta"]))
    return _json({"datos": datos, "toml": a_toml(datos, f"Importado de {Path(p['ruta']).name}")})


def corregir(peticion: str) -> str:
    p = json.loads(peticion)
    return _json(aplicar_correcciones(Path(p["ruta"]), Path(p["destino"]), p["correcciones"], p["codigo"]))
