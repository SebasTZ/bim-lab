"""Reglas de un proyecto: qué IDS, qué nomenclatura, qué matriz y qué MIDP se aplican juntos.

Cada proyecto es un archivo TOML (`lab.toml`, `proyectos/CSTM.toml`). Las rutas que
declara son relativas a la raíz del repositorio.
"""
from __future__ import annotations

import tomllib
from dataclasses import dataclass
from pathlib import Path

from .ids_builder import esta_al_dia, validar_matriz


class ConfiguracionInvalida(Exception):
    pass


@dataclass(frozen=True)
class Reglas:
    """Todo lo que se necesita para auditar un archivo."""

    ids: Path
    naming: dict | None = None  # None = no se revisa el nombre del archivo
    matriz: dict | None = None  # Aporta la capa 3 y los requisitos de revisión manual
    midp: dict | None = None    # None = no se compara con el plan de entregas
    codigo: str = ""
    nombre: str = ""


def _leer_toml(ruta: Path, que: str) -> dict:
    try:
        return tomllib.loads(ruta.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise ConfiguracionInvalida(f"no se encontró {que} '{ruta}'") from None
    except tomllib.TOMLDecodeError as exc:
        raise ConfiguracionInvalida(f"{que} '{ruta}' tiene un error de sintaxis TOML: {exc}") from exc


def cargar_reglas(
    config: Path,
    *,
    raiz: Path = Path("."),
    ids: Path | None = None,
    revisar_nombre: bool = True,
) -> Reglas:
    """Lee la configuración. Con un `ids` distinto al del proyecto solo se aplica ese IDS.

    La capa 3 y el MIDP pertenecen a la matriz del proyecto: no tendría sentido
    mezclarlos con las reglas de otro.
    """
    cfg = _leer_toml(config, "la configuración")
    if "ids" not in cfg or "default" not in cfg["ids"]:
        raise ConfiguracionInvalida(f"'{config}' no declara [ids] default")

    propio = raiz / cfg["ids"]["default"]
    elegido = ids or propio
    if not elegido.exists():
        raise ConfiguracionInvalida(f"no se encontró el IDS '{elegido}'")

    es_del_proyecto = elegido.resolve() == propio.resolve()
    matriz = midp = None
    if es_del_proyecto:
        if ruta := cfg.get("requisitos", {}).get("matriz"):
            matriz = _leer_toml(raiz / ruta, "la matriz de requisitos")
            validar_matriz(matriz)
            # Con un .ids viejo, un requisito nuevo de la matriz no se evaluaría y nadie lo notaría
            if not esta_al_dia(propio, matriz):
                raise ConfiguracionInvalida(
                    f"'{cfg['ids']['default']}' no coincide con su matriz. Actualícelo con: python scripts/generar_ids.py {ruta}"
                )
        if ruta := cfg.get("midp", {}).get("archivo"):
            midp = _leer_toml(raiz / ruta, "el MIDP")
            for numero, entregable in enumerate(midp.get("entregable", []), start=1):
                if not entregable.get("contenedor"):
                    titulo = entregable.get("titulo", "sin título")
                    raise ConfiguracionInvalida(f"en '{ruta}', el entregable {numero} ({titulo}) no declara su 'contenedor'")

    proyecto = cfg.get("proyecto", {})
    return Reglas(
        ids=elegido,
        naming=cfg.get("naming") if revisar_nombre else None,
        matriz=matriz,
        midp=midp,
        codigo=proyecto.get("codigo", ""),
        nombre=proyecto.get("nombre", ""),
    )
