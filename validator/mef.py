"""Lee los formatos oficiales del Plan BIM Perú (Excel del MEF) y los convierte en datos del validador.

  Formato N° 08 MIDP y N° 09 TIDP  →  plan de entregas (requisitos/*-midp.toml)
  Formato N° 03 PIR  y N° 04 EIR   →  borrador de la matriz de requisitos

Las plantillas se descargan de https://mef.gob.pe/planbimperu/recursosbim.html
(RD N° 0005-2021-EF/63.01). No se incluyen en este repositorio.

Cada entidad mueve filas, agrega columnas o cambia el título de una hoja. Por eso no se
leen celdas fijas: se buscan los encabezados que define el instructivo de cada formato.
"""
from __future__ import annotations

import io
import re
from dataclasses import dataclass
from pathlib import Path

from .modelo import normalizar


class FormatoNoReconocido(Exception):
    pass


# Campos del convenio de nomenclatura, en el orden del Formato N° 08 (sección B)
CAMPOS_CODIGO = {
    "proyecto": ("codigo de inversion", "codigo de la inversion"),
    "originador": ("autor",),
    "volumen": ("volumen o sistema", "volumen/sistema", "volumen"),
    "nivel": ("nivel o localizacion", "nivel/localizacion", "nivel"),
    "tipo": ("tipo de documento", "tipo"),
    "disciplina": ("disciplina",),
    "numero": ("numero",),
}
OTROS_CAMPOS = {
    "referencia": ("numero de referencia",),
    "titulo": ("titulo del contenedor de informacion", "titulo del contenedor"),
    "descripcion": ("descripcion del contenedor de informacion", "descripcion del contenedor"),
    "paquete": ("paquete de trabajo", "paquete de trabajo (si aplica)"),
    "formato": ("formato o extension", "formato/extension", "extension"),
    "predecesores": ("predecesores o dependencias", "predecesores", "dependencias"),
    "estado": ("codigo de estado",),
    "revision": ("revision",),
}
CAMPOS_HITO = {
    "responsable": ("parte responsable",),
    "lod": ("lod", "nivel de detalle"),
    "loi": ("loi", "nivel de informacion"),
    "documentacion": ("documentacion asociada",),
    "produccion": ("tiempo estimado de produccion",),
    "plazo": ("plazo de entrega",),
}
_VACIOS = {"", "-", "n/a", "na", "no aplica"}
_FILAS_VACIAS = 5  # Tras tantas filas en blanco seguidas, la tabla terminó


@dataclass
class _Hoja:
    """Hoja con las celdas combinadas ya repartidas: cada celda devuelve el texto que se ve en ella."""

    nombre: str
    celdas: list[list[str]]

    def texto(self, fila: int, columna: int) -> str:
        if 0 <= fila < len(self.celdas) and 0 <= columna < len(self.celdas[fila]):
            return self.celdas[fila][columna]
        return ""

    @property
    def filas(self) -> int:
        return len(self.celdas)

    @property
    def columnas(self) -> int:
        return max((len(f) for f in self.celdas), default=0)


def _abrir(origen: Path | bytes) -> list[_Hoja]:
    from zipfile import BadZipFile

    from openpyxl import load_workbook
    from openpyxl.utils.exceptions import InvalidFileException

    fuente = io.BytesIO(origen) if isinstance(origen, bytes) else origen
    try:
        libro = load_workbook(fuente, data_only=True)
    except (InvalidFileException, BadZipFile, KeyError, OSError) as exc:
        raise FormatoNoReconocido("no es un libro de Excel (.xlsx). Si es .xls, ábralo y guárdelo como .xlsx") from exc

    hojas = []
    for ws in libro.worksheets:
        celdas = [[_plano(v) for v in fila] for fila in ws.iter_rows(values_only=True)]
        for rango in ws.merged_cells.ranges:
            origen_texto = celdas[rango.min_row - 1][rango.min_col - 1]
            for f in range(rango.min_row - 1, min(rango.max_row, len(celdas))):
                for c in range(rango.min_col - 1, min(rango.max_col, len(celdas[f]))):
                    celdas[f][c] = origen_texto
        hojas.append(_Hoja(ws.title, celdas))
    return hojas


def _plano(valor) -> str:
    if valor is None:
        return ""
    if isinstance(valor, float) and valor.is_integer():
        valor = int(valor)
    return re.sub(r"[ \t]+", " ", str(valor)).strip()


def _clave(texto: str) -> str:
    """'B.1 Código de  Inversión:' -> 'codigo de inversion'"""
    limpio = normalizar(texto.replace("\n", " "))
    limpio = re.sub(r"^[a-g]?\.?\d*(\.\d+)*[.)]?\s+(?=\D)", "", limpio)
    return limpio.rstrip(" :*").strip()


def _es(texto: str, nombres: tuple[str, ...]) -> bool:
    clave = _clave(texto)
    # "(si aplica)" y aclaraciones similares no cambian de qué columna se trata
    return clave in nombres or re.sub(r"\s*\(.*\)$", "", clave) in nombres


def _vacio(texto: str) -> bool:
    return normalizar(texto) in _VACIOS


# ───────────────────────── Formato 08 / 09: MIDP y TIDP ─────────────────────────


def _fila_encabezado(hoja: _Hoja) -> int | None:
    """Fila donde están los campos del código: la que reúne más de ellos."""
    mejor, puntaje = None, 0
    for f in range(min(hoja.filas, 80)):
        fila = [hoja.texto(f, c) for c in range(hoja.columnas)]
        hallados = sum(any(_es(t, nombres) for t in fila) for nombres in CAMPOS_CODIGO.values())
        if hallados > puntaje:
            mejor, puntaje = f, hallados
    return mejor if puntaje >= 5 else None


def _columna(hoja: _Hoja, fila: int, nombres: tuple[str, ...], desde: int = 0, hasta: int | None = None) -> int | None:
    """Busca el encabezado en su fila y en las vecinas: los formatos usan encabezados de varios niveles."""
    for f in (fila, fila - 1, fila + 1, fila - 2, fila + 2, fila - 3):
        for c in range(desde, hasta if hasta is not None else hoja.columnas):
            if _es(hoja.texto(f, c), nombres):
                return c
    return None


def _bloques_hito(hoja: _Hoja, fila: int, desde: int) -> list[tuple[str, dict[str, int]]]:
    """Cada hito ocupa un bloque de columnas con su nombre arriba. Devuelve (nombre, columnas)."""
    inicios: list[tuple[int, str]] = []
    for c in range(desde, hoja.columnas):
        for f in range(max(0, fila - 5), fila + 1):
            texto = hoja.texto(f, c)
            if re.match(r"^hito\b", _clave(texto)) and texto != (inicios[-1][1] if inicios else None):
                inicios.append((c, texto))
                break
    bloques = []
    for i, (inicio, nombre) in enumerate(inicios):
        fin = inicios[i + 1][0] if i + 1 < len(inicios) else hoja.columnas
        columnas = {campo: _columna(hoja, fila, n, inicio, fin) for campo, n in CAMPOS_HITO.items()}
        columnas = {k: v for k, v in columnas.items() if v is not None}
        if columnas:
            bloques.append((nombre.replace("\n", " "), columnas))
    return bloques


def leer_midp(origen: Path | bytes) -> dict:
    """Convierte un MIDP o TIDP oficial en la estructura de requisitos/*-midp.toml."""
    for hoja in _abrir(origen):
        fila = _fila_encabezado(hoja)
        if fila is None:
            continue
        codigo = {campo: _columna(hoja, fila, nombres) for campo, nombres in CAMPOS_CODIGO.items()}
        otros = {campo: _columna(hoja, fila, nombres) for campo, nombres in OTROS_CAMPOS.items()}
        ultima = max(c for c in codigo.values() if c is not None)
        hitos = _bloques_hito(hoja, fila, ultima + 1)
        return _filas_midp(hoja, fila, codigo, otros, hitos)
    raise FormatoNoReconocido(
        "no se encontró la tabla del MIDP: se buscan los encabezados Código de inversión, Autor, Volumen o sistema, "
        "Nivel o localización, Tipo de documento, Disciplina y Número (Formato N° 08 o N° 09)"
    )


def _filas_midp(hoja: _Hoja, fila: int, codigo: dict, otros: dict, hitos: list) -> dict:
    entregables: list[dict] = []
    avisos: list[str] = []
    vistos: dict[str, int] = {}
    blancas = 0

    for f in range(fila + 1, hoja.filas):
        valores = {k: hoja.texto(f, c) if c is not None else "" for k, c in codigo.items()}
        partes = [v for v in valores.values() if not _vacio(v)]
        if len(partes) < 3:
            blancas += not any(hoja.texto(f, c) for c in range(hoja.columnas))
            if blancas >= _FILAS_VACIAS:
                break
            continue
        if any(_es(v, CAMPOS_CODIGO[k]) for k, v in valores.items() if v):
            continue  # Encabezado repetido (combinado o de otra página)
        blancas = 0

        faltan = [k for k, v in valores.items() if _vacio(v)]
        contenedor = "-".join(re.sub(r"\s+", "", p) for p in partes).upper()
        if faltan:
            avisos.append(f"Fila {f + 1}: '{contenedor}' no declara {', '.join(faltan)}; el código queda con {len(partes)} campos")
        if contenedor in vistos:
            avisos.append(f"Fila {f + 1}: '{contenedor}' ya figura en la fila {vistos[contenedor]}")
        vistos.setdefault(contenedor, f + 1)

        entregable: dict = {
            "contenedor": contenedor,
            "titulo": _otro(hoja, f, otros, "titulo") or _otro(hoja, f, otros, "descripcion") or contenedor,
            "disciplina": valores["disciplina"].upper(),
            "formato": _otro(hoja, f, otros, "formato"),
        }
        for campo in ("referencia", "paquete", "predecesores", "estado", "revision"):
            if texto := _otro(hoja, f, otros, campo):
                entregable[campo] = texto
        entregable |= _entregas(hoja, f, hitos)
        if not entregable["formato"]:
            avisos.append(f"Fila {f + 1}: '{contenedor}' no indica formato; no se podrá exigir como modelo IFC")
        entregables.append(entregable)

    if not entregables:
        raise FormatoNoReconocido(f"la hoja '{hoja.nombre}' tiene los encabezados del MIDP, pero ninguna fila llena")
    return {
        "meta": {
            "proyecto": entregables[0]["contenedor"].split("-")[0],
            "titulo": "Programa General de Desarrollo de la Información (MIDP)",
            "fuente": f"Formato oficial del MEF, hoja '{hoja.nombre}'",
        },
        "entregable": entregables,
        "avisos": avisos,
    }


def _otro(hoja: _Hoja, f: int, otros: dict, campo: str) -> str:
    columna = otros[campo]
    texto = hoja.texto(f, columna) if columna is not None else ""
    return "" if _vacio(texto) else texto.replace("\n", " ")


def _entregas(hoja: _Hoja, f: int, hitos: list) -> dict:
    """Hitos en los que se entrega este contenedor, con su plazo y su nivel de información."""
    nombres, responsables, niveles, plazos = [], [], [], []
    for nombre, columnas in hitos:
        datos = {k: hoja.texto(f, c) for k, c in columnas.items()}
        datos = {k: v for k, v in datos.items() if not _vacio(v)}
        # Que haya un responsable no basta: suele estar escrito en todos los hitos
        if not datos.keys() & {"plazo", "lod", "loi", "produccion"}:
            continue
        nombres.append(nombre)
        responsables.append(datos.get("responsable", ""))
        plazos.append(datos.get("plazo", ""))
        niveles.append(" / ".join(v for v in (datos.get("lod"), datos.get("loi")) if v))
    if not nombres:
        return {}
    salida: dict = {"hito": nombres[0]} if len(nombres) == 1 else {"hitos": nombres}
    if responsable := next(filter(None, responsables), None):
        salida["responsable"] = responsable.replace("\n", " ")
    if any(plazos):
        salida["plazo"] = "; ".join(filter(None, plazos)).replace("\n", " ")
    if any(niveles):
        salida["loin"] = "; ".join(filter(None, niveles))
    return salida


# ───────────────────────── Formato 03 / 04: PIR y EIR ─────────────────────────


def _tabla(hojas: list[_Hoja], columnas: dict[str, tuple[str, ...]]) -> list[dict[str, str]]:
    """Filas de la primera tabla cuyo encabezado reúne todas las columnas pedidas."""
    for hoja in hojas:
        for f in range(hoja.filas):
            indices = {
                campo: next((c for c in range(hoja.columnas) if _es(hoja.texto(f, c), nombres)), None)
                for campo, nombres in columnas.items()
            }
            if None in indices.values():
                continue
            filas, previa = [], None
            for g in range(f + 1, hoja.filas):
                fila = {campo: hoja.texto(g, c) for campo, c in indices.items()}
                llenas = [v for v in fila.values() if v]
                # Un título de sección combinado repite el mismo texto en toda la fila: ahí termina la tabla
                if len(llenas) < 2 or len(set(llenas)) == 1:
                    if filas:
                        break
                    continue
                if fila != previa and not any(_es(v, columnas[k]) for k, v in fila.items() if v):
                    filas.append(fila)
                previa = fila
            if filas:
                return filas
    return []


def _dato(hojas: list[_Hoja], nombres: tuple[str, ...]) -> str:
    """Valor que acompaña a una etiqueta: la primera celda llena a su derecha o, si no hay, la de abajo."""
    for hoja in hojas:
        for f in range(hoja.filas):
            for c in range(hoja.columnas):
                if not _es(hoja.texto(f, c), nombres):
                    continue
                etiqueta = hoja.texto(f, c)
                derecha = next((hoja.texto(f, k) for k in range(c + 1, hoja.columnas) if hoja.texto(f, k) not in ("", etiqueta)), "")
                if derecha or hoja.texto(f + 1, c):
                    return derecha or hoja.texto(f + 1, c)
    return ""


def _linea(texto: str, tope: int = 90) -> str:
    """Primera línea de un texto largo, para usarla como nombre."""
    primera = re.sub(r"^[-•·*\s]+", "", texto.strip().split("\n")[0]).rstrip(" .;:")
    return primera if len(primera) <= tope else primera[: tope - 1].rsplit(" ", 1)[0] + "…"


def leer_matriz(origen: Path | bytes) -> dict:
    """Borrador de matriz desde un PIR (Formato 03) o un EIR (Formato 04).

    Esos formatos son texto libre: no dicen qué clase IFC ni qué propiedad revisar. Todo entra
    como `manual`; alguien debe decidir qué requisitos se convierten en regla y completar `exige`.
    """
    hojas = _abrir(origen)
    pir = _tabla(hojas, {
        "hito": ("hito de la inversion",),
        "requisito": ("requisitos de informacion",),
        "contenedor": ("contenedor de informacion",),
        "criterio": ("criterio de aceptacion", "criterios de aceptacion"),
    })
    calidad = _tabla(hojas, {
        "aspecto": ("aspecto del modelo de informacion",),
        "criterio": ("requisitos de calidad",),
    })
    entregables = _tabla(hojas, {
        "hito": ("hito de la inversion",),
        "entregables": ("entregables",),
        "plazo": ("plazo de entrega",),
    })
    if not pir and not calidad:
        raise FormatoNoReconocido(
            "no se encontró la tabla de requisitos: se busca 'Requisitos de información' y 'Criterio de aceptación' "
            "(Formato N° 03, D.2) o 'Aspecto del modelo de información' y 'Requisitos de calidad' (Formato N° 04, F.7)"
        )

    codigo = re.sub(r"\W", "", _dato(hojas, ("cui o codigo de idea", "cui", "codigo unico de inversion"))) or "PROYECTO"
    necesidades: list[dict] = []
    requisitos: list[dict] = []

    def agregar(pregunta: str, nombre: str, descripcion: str, fuente: str, hito: str = "") -> None:
        n = len(necesidades) + 1
        necesidades.append({"id": f"PIR-{n:02d}", "pregunta": pregunta, "decision": "Por definir: qué decide la entidad con esta información", **({"hito": hito} if hito else {})})
        requisitos.append({
            "id": f"R{n:02d}", "nombre": nombre, "responde_a": f"PIR-{n:02d}", "clase": "PROPUESTA",
            "fuente": fuente, "capa": "manual", "descripcion": descripcion,
        })

    for fila in pir:
        agregar(
            _linea(fila["requisito"], 200), _linea(fila["requisito"]),
            " ".join((fila["criterio"] or fila["requisito"]).split()), "Formato N° 03 PIR, sección D.2", _linea(fila["hito"]),
        )
    for fila in calidad:
        agregar(
            f"¿El modelo cumple los requisitos de calidad de '{_linea(fila['aspecto'])}'?", _linea(fila["aspecto"]),
            " ".join((fila["criterio"] or fila["aspecto"]).split()), "Formato N° 04 EIR, sección F.7",
        )

    return {
        "meta": {
            "proyecto": codigo,
            "titulo": _linea(_dato(hojas, ("nombre de la inversion",)), 160) or f"Requisitos de {codigo}",
            "version": "0.1.0",
            "ifc_version": ["IFC4"],
            "clase": "PROPUESTA",
            "salida": f"ids/{codigo}-requisitos.ids",
        },
        "necesidad": necesidades,
        "requisito": requisitos,
        "entregables_por_hito": [{k: " ".join(v.split()) for k, v in e.items()} for e in entregables],
    }


# ───────────────────────── Salida TOML ─────────────────────────


def _valor(v) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "[" + ", ".join(_valor(x) for x in v) + "]"
    texto = str(v).replace("\\", "\\\\").replace('"', '\\"')
    return '"' + re.sub(r"\s*\n\s*", " ", texto) + '"'


def _bloque(titulo: str, datos: dict) -> list[str]:
    ancho = max(len(k) for k in datos)
    return [titulo, *(f"{k.ljust(ancho)} = {_valor(v)}" for k, v in datos.items()), ""]


def a_toml(datos: dict, cabecera: str = "") -> str:
    """Escribe la matriz o el MIDP con el mismo estilo que los archivos del repositorio."""
    lineas = [f"# {linea}".rstrip() for linea in cabecera.splitlines()] + ([""] if cabecera else [])
    lineas += _bloque("[meta]", datos["meta"])
    for tabla in ("necesidad", "requisito", "entregable"):
        for fila in datos.get(tabla, []):
            lineas += _bloque(f"[[{tabla}]]", fila)
    return "\n".join(lineas).rstrip() + "\n"
