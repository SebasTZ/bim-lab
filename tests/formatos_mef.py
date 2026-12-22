"""Libros de Excel armados con los encabezados que describen los instructivos del MEF.

No son las plantillas oficiales (se descargan de mef.gob.pe): reproducen su estructura,
con encabezados combinados en varios niveles, para probar el importador.
"""
from __future__ import annotations

import io

from openpyxl import Workbook


def _bytes(libro: Workbook) -> bytes:
    memoria = io.BytesIO()
    libro.save(memoria)
    return memoria.getvalue()


def midp(filas: list[dict], hitos: tuple[str, ...] = ("Hito 1: Anteproyecto", "Hito 2: Expediente técnico")) -> bytes:
    """Formato N° 08. Cada fila: codigo (7 campos), titulo, formato y entregas {hito: {campo: valor}}."""
    libro = Workbook()
    portada = libro.active
    portada.title = "Portada"
    portada["A1"] = "FORMATO N° 08: PROGRAMA GENERAL DE DESARROLLO DE LA INFORMACIÓN (MIDP)"

    ws = libro.create_sheet("MIDP")
    ws["A1"] = "Programa General de Desarrollo de la Información"
    ws.merge_cells("A1:H1")
    bloques = [
        ("A. Contenedor de información", ["A.1 Número de referencia", "A.2 Título del contenedor de información", "A.3 Descripción del contenedor de información", "A.4 Paquete de trabajo (si aplica)", "A.5 Formato o extensión", "A.6 Escala"]),
        ("B. Nomenclatura del contenedor", ["B.1 Código de inversión", "B.2 Autor", "B.3 Volumen o\nsistema", "B.4 Nivel o localización", "B.5 Tipo de documento", "B.6 Disciplina", "B.7 Número"]),
        ("C. Relación", ["C.1 Predecesores o dependencias"]),
    ]
    sub_hito = ["Parte Responsable", "LOD", "LOI", "Documentación asociada", "Tiempo estimado de producción", "Plazo de entrega"]
    bloques += [(h, sub_hito) for h in hitos]

    columna, indice = 1, {}
    for titulo, campos in bloques:
        ws.cell(4, columna, titulo)
        if len(campos) > 1:
            ws.merge_cells(start_row=4, end_row=4, start_column=columna, end_column=columna + len(campos) - 1)
        for campo in campos:
            ws.cell(5, columna, campo)
            # El encabezado oficial ocupa dos filas
            ws.merge_cells(start_row=5, end_row=6, start_column=columna, end_column=columna)
            indice[(titulo, campo)] = columna
            columna += 1

    def poner(fila: int, titulo: str, campo: str, valor) -> None:
        ws.cell(fila, indice[(titulo, campo)], valor)

    contenedor, nomenclatura = bloques[0][0], bloques[1][0]
    for n, datos in enumerate(filas):
        fila = 7 + n
        poner(fila, contenedor, "A.1 Número de referencia", n + 1)
        poner(fila, contenedor, "A.2 Título del contenedor de información", datos["titulo"])
        poner(fila, contenedor, "A.5 Formato o extensión", datos["formato"])
        for campo, valor in zip(bloques[1][1], datos["codigo"]):
            poner(fila, nomenclatura, campo, valor)
        for hito, entrega in datos.get("entregas", {}).items():
            for campo, valor in entrega.items():
                poner(fila, hito, campo, valor)
    return _bytes(libro)


def pir(requisitos: list[tuple[str, str, str, str]]) -> bytes:
    """Formato N° 03, sección D.2: hito, requisito, contenedor y criterio de aceptación."""
    libro = Workbook()
    ws = libro.active
    ws.title = "PIR"
    ws["A1"] = "FORMATO N° 03: REQUISITOS DE INFORMACIÓN DEL PROYECTO (PIR)"
    ws["A3"], ws["C3"] = "A.1 CUI o código de idea", 2550234
    ws["A4"], ws["C4"] = "A.2 Nombre de la inversión", "Creación del centro de salud I-4 (caso ficticio)"
    ws.merge_cells("A3:B3")
    ws.merge_cells("A4:B4")
    ws["A8"] = "D.2 Requisitos de información por hito"
    ws.merge_cells("A8:G8")
    for c, titulo in enumerate(
        ("Fase", "Hito de la inversión", "Actividades", "Factores externos e internos", "Requisitos de información", "Contenedor de información", "Criterio de aceptación"), start=1
    ):
        ws.cell(9, c, titulo)
    for n, (hito, requisito, contenedor, criterio) in enumerate(requisitos):
        for c, valor in ((1, "Ejecución"), (2, hito), (5, requisito), (6, contenedor), (7, criterio)):
            ws.cell(10 + n, c, valor)
    fin = 10 + len(requisitos)
    ws.cell(fin, 1, "E. Aprobaciones")
    ws.merge_cells(start_row=fin, end_row=fin, start_column=1, end_column=7)
    ws.cell(fin + 1, 1, "Elaborado por")
    ws.cell(fin + 1, 2, "Unidad ejecutora")
    return _bytes(libro)


def eir(calidad: list[tuple[str, str]]) -> bytes:
    """Formato N° 04, sección F.7: aspecto del modelo y requisitos de calidad."""
    libro = Workbook()
    ws = libro.active
    ws.title = "EIR"
    ws["A2"], ws["B2"] = "CUI", "2550234"
    ws["A5"], ws["B5"], ws["C5"], ws["D5"] = "Hito de la inversión", "Actividades", "Entregables", "Plazo de entrega"
    ws["A6"], ws["C6"], ws["D6"] = "Anteproyecto", "Modelo de arquitectura", "45 días"
    ws["A9"] = "F.7 Requisitos de calidad de los modelos"
    ws.merge_cells("A9:B9")
    ws["A10"], ws["B10"] = "Aspecto del modelo de información", "Requisitos de calidad"
    for n, (aspecto, criterio) in enumerate(calidad):
        ws.cell(11 + n, 1, aspecto)
        ws.cell(11 + n, 2, criterio)
    return _bytes(libro)
