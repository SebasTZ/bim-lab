"""Compara dos auditorías observación por observación.

La clave de cada observación es (regla, elemento, exigencia). Así, si se corrigen 5 de
30 muros, la comparación dice "5 cerradas, 25 persistentes" y no "la regla sigue fallando".
"""
from __future__ import annotations

from collections import Counter

Clave = tuple[str, str, str]


def _observaciones(reporte: dict) -> dict[Clave, dict]:
    mapa: dict[Clave, dict] = {}
    for chk in reporte.get("checks", []):
        for issue in chk.get("issues", []):
            clave = (chk["code"], issue.get("guid") or "", issue.get("requirement") or issue["message"])
            mapa[clave] = {
                "file": reporte["file"],
                "code": chk["code"],
                "rule": chk["name"],
                "source": chk["source"],
                **issue,
            }
    return mapa


def _emparejar(actuales: list[dict], previos: list[dict]) -> list[tuple[dict, dict | None]]:
    """Une cada archivo con su versión anterior: por nombre o, si lo renombraron, por IfcProject."""
    libres = {r["file"]: r for r in previos}
    parejas: list[tuple[dict, dict | None]] = []
    sin_pareja: list[dict] = []
    for rep in actuales:
        if rep["file"] in libres:
            parejas.append((rep, libres.pop(rep["file"])))
        else:
            sin_pareja.append(rep)

    # Solo si el GlobalId identifica a un único candidato en cada lado: ante la duda, no se adivina
    guids_act = Counter(r.get("project_guid") for r in sin_pareja)
    guids_prev = Counter(r.get("project_guid") for r in libres.values())
    for rep in sin_pareja:
        guid = rep.get("project_guid")
        previo = None
        if guid and guids_act[guid] == 1 and guids_prev[guid] == 1:
            previo = next(r for r in libres.values() if r.get("project_guid") == guid)
            del libres[previo["file"]]
        parejas.append((rep, previo))
    return parejas


def _cambio(previo: str | None, actual: str) -> str:
    if previo is None:
        return "NUEVO"
    if previo == actual:
        return "SIN CAMBIO"
    return "SUBSANADO" if actual == "PASS" else "REGRESION"


def comparar(actual: dict, previo: dict) -> dict:
    """Mide el cierre de observaciones entre la auditoría previa y la actual."""
    if previo.get("format", 1) < 2:
        raise ValueError(
            "el reporte previo se generó con una versión anterior del validador, que no guardaba "
            "las observaciones por elemento. Vuelva a auditar esa revisión y use el JSON nuevo"
        )

    cerradas: list[dict] = []
    persistentes: list[dict] = []
    nuevas: list[dict] = []
    por_archivo: list[dict] = []

    parejas = _emparejar(actual.get("reports", []), previo.get("reports", []))
    for rep, anterior in parejas:
        obs_act = _observaciones(rep)
        obs_prev = _observaciones(anterior) if anterior else {}
        propias = {
            "cerradas": [obs_prev[k] for k in obs_prev if k not in obs_act],
            "persistentes": [obs_act[k] for k in obs_act if k in obs_prev],
            "nuevas": [obs_act[k] for k in obs_act if k not in obs_prev],
        }
        cerradas += propias["cerradas"]
        persistentes += propias["persistentes"]
        nuevas += propias["nuevas"]
        por_archivo.append(
            {
                "file": rep["file"],
                "file_previo": anterior["file"] if anterior else None,
                "previo": anterior["verdict"] if anterior else "-",
                "actual": rep["verdict"],
                "cambio": _cambio(anterior["verdict"] if anterior else None, rep["verdict"]),
                **{k: len(v) for k, v in propias.items()},
            }
        )

    # Un archivo que no volvió a entregarse no cierra nada: se informa aparte
    vistos = {anterior["file"] for _, anterior in parejas if anterior}
    ausentes = [r["file"] for r in previo.get("reports", []) if r["file"] not in vistos]
    por_archivo += [
        {
            "file": archivo,
            "file_previo": archivo,
            "previo": next(r["verdict"] for r in previo["reports"] if r["file"] == archivo),
            "actual": "-",
            "cambio": "NO ENTREGADO",
            "cerradas": 0,
            "persistentes": 0,
            "nuevas": 0,
        }
        for archivo in ausentes
    ]

    return {
        "previo_generado": previo.get("generated_at", ""),
        "previo_ids": previo.get("ids", ""),
        "mismo_ids": previo.get("ids") == actual.get("ids"),
        "cerradas": cerradas,
        "persistentes": persistentes,
        "nuevas": nuevas,
        "por_archivo": por_archivo,
    }
