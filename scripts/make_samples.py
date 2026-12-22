"""Genera los modelos IFC de prueba, con geometría para verlos en el visor 3D.

Uso:
    python scripts/make_samples.py           (escribe los modelos en samples/)
    python scripts/make_samples.py --check   (falla si los versionados no coinciden)

Cada proyecto tiene un modelo que cumple y otro con errores puestos a propósito:
    samples/                 LAB01, un módulo de cuatro muros
    samples/cstm/            CSTM, bloque asistencial del Centro de Salud I-4 (caso ficticio)

Los GlobalId y la fecha son fijos: volver a generar no cambia los archivos.
"""
from __future__ import annotations

import argparse
import re
import sys
import uuid
from pathlib import Path

import ifcopenshell
import ifcopenshell.guid

ESPACIO = uuid.UUID("b1a1ab00-0000-5000-8000-000000000001")
GROSOR = 0.20       # Muros, en metros
ALTO = 3.00         # Altura de muros
COLORES = {         # R, G, B, transparencia
    "muro": (0.93, 0.90, 0.84, 0.0),
    "puerta": (0.62, 0.44, 0.27, 0.0),
    "ventana": (0.55, 0.75, 0.86, 0.55),
    "losa": (0.72, 0.72, 0.70, 0.0),
    "equipo": (0.36, 0.55, 0.68, 0.0),
    "ambiente": (0.42, 0.62, 0.50, 0.7),
}


class Constructor:
    """Arma un IFC4 en metros con GlobalId deterministas."""

    def __init__(self, archivo: str, proyecto: str):
        self.archivo = archivo
        self.m = ifcopenshell.file(schema="IFC4")
        self._estilos: dict[str, ifcopenshell.entity_instance] = {}
        self._contenidos: dict[int, list] = {}
        m = self.m
        origen = m.createIfcAxis2Placement3D(m.createIfcCartesianPoint((0.0, 0.0, 0.0)))
        contexto = m.createIfcGeometricRepresentationContext(None, "Model", 3, 1e-5, origen)
        self.cuerpo = m.createIfcGeometricRepresentationSubContext(
            "Body", "Model", None, None, None, None, contexto, None, "MODEL_VIEW", None
        )
        unidades = m.createIfcUnitAssignment([
            m.createIfcSIUnit(None, "LENGTHUNIT", None, "METRE"),
            m.createIfcSIUnit(None, "AREAUNIT", None, "SQUARE_METRE"),
            m.createIfcSIUnit(None, "VOLUMEUNIT", None, "CUBIC_METRE"),
            m.createIfcSIUnit(None, "PLANEANGLEUNIT", None, "RADIAN"),
        ])
        self.proyecto = m.create_entity(
            "IfcProject", GlobalId=self.guid("proyecto"), Name=proyecto,
            RepresentationContexts=[contexto], UnitsInContext=unidades,
        )
        self.terreno = self._espacial("IfcSite", "Terreno", self.proyecto)
        self.edificio = self._espacial("IfcBuilding", "Bloque B01", self.terreno)

    def guid(self, clave: str) -> str:
        return ifcopenshell.guid.compress(uuid.uuid5(ESPACIO, f"{self.archivo}/{clave}").hex)

    # ── Estructura espacial ──────────────────────────────────────────

    def _agregar(self, padre, hijo) -> None:
        self.m.create_entity(
            "IfcRelAggregates", GlobalId=self.guid(f"agrega/{padre.id()}/{hijo.id()}"),
            RelatingObject=padre, RelatedObjects=[hijo],
        )

    def _posicion(self, padre, x: float, y: float, z: float, girado: bool = False):
        m = self.m
        ejes = m.createIfcAxis2Placement3D(
            m.createIfcCartesianPoint((x, y, z)),
            m.createIfcDirection((0.0, 0.0, 1.0)),
            m.createIfcDirection((0.0, 1.0, 0.0) if girado else (1.0, 0.0, 0.0)),
        )
        return m.createIfcLocalPlacement(getattr(padre, "ObjectPlacement", None), ejes)

    def _espacial(self, clase: str, nombre: str, padre, z: float = 0.0, **extra):
        elemento = self.m.create_entity(
            clase, GlobalId=self.guid(f"{clase}/{nombre}"), Name=nombre,
            ObjectPlacement=self._posicion(padre, 0.0, 0.0, z), **extra,
        )
        self._agregar(padre, elemento)
        return elemento

    def nivel(self, nombre: str, elevacion: float):
        return self._espacial("IfcBuildingStorey", nombre, self.edificio, elevacion, Elevation=elevacion)

    # ── Geometría ────────────────────────────────────────────────────

    def _estilo(self, material: str):
        if material not in self._estilos:
            m, (r, g, b, t) = self.m, COLORES[material]
            acabado = m.createIfcSurfaceStyleShading(m.createIfcColourRgb(None, r, g, b), t)
            self._estilos[material] = m.createIfcSurfaceStyle(material, "BOTH", [acabado])
        return self._estilos[material]

    def _caja(self, dx: float, dy: float, dz: float, material: str | None):
        """Prisma con una esquina en el origen local."""
        m = self.m
        perfil = m.createIfcRectangleProfileDef(
            "AREA", None, m.createIfcAxis2Placement2D(m.createIfcCartesianPoint((dx / 2, dy / 2))), dx, dy
        )
        solido = m.createIfcExtrudedAreaSolid(
            perfil, m.createIfcAxis2Placement3D(m.createIfcCartesianPoint((0.0, 0.0, 0.0))),
            m.createIfcDirection((0.0, 0.0, 1.0)), dz,
        )
        if material:
            m.createIfcStyledItem(solido, [self._estilo(material)], None)
        forma = m.createIfcShapeRepresentation(self.cuerpo, "Body", "SweptSolid", [solido])
        return m.createIfcProductDefinitionShape(None, None, [forma])

    # ── Elementos ────────────────────────────────────────────────────

    def ubicar(self, elemento, contenedor) -> None:
        """Asigna el elemento a su nivel o ambiente. Se escribe una sola relación por contenedor."""
        self._contenidos.setdefault(contenedor.id(), []).append(elemento)

    def propiedades(self, elemento, conjunto: str, valores: dict) -> None:
        m = self.m
        tipos = {bool: "IfcBoolean", str: "IfcLabel", float: "IfcReal"}
        lista = [
            m.createIfcPropertySingleValue(k, None, m.create_entity(tipos[type(v)], v), None)
            for k, v in valores.items()
        ]
        pset = m.create_entity(
            "IfcPropertySet", GlobalId=self.guid(f"pset/{conjunto}/{elemento.GlobalId}"), Name=conjunto, HasProperties=lista
        )
        m.create_entity(
            "IfcRelDefinesByProperties", GlobalId=self.guid(f"rel-pset/{conjunto}/{elemento.GlobalId}"),
            RelatedObjects=[elemento], RelatingPropertyDefinition=pset,
        )

    def _area(self, elemento, area: float) -> None:
        m = self.m
        qto = m.create_entity(
            "IfcElementQuantity", GlobalId=self.guid(f"qto/{elemento.GlobalId}"), Name="Qto_SpaceBaseQuantities",
            Quantities=[m.createIfcQuantityArea("NetFloorArea", None, None, area, None)],
        )
        m.create_entity(
            "IfcRelDefinesByProperties", GlobalId=self.guid(f"rel-qto/{elemento.GlobalId}"),
            RelatedObjects=[elemento], RelatingPropertyDefinition=qto,
        )

    def muro(self, clave: str, nivel, desde: tuple, hasta: tuple, nombre: str | None = None, *,
             exterior: bool = False, con_pset: bool = True, asignar: bool = True):
        """Muro recto en X o en Y, entre los dos puntos de su eje."""
        (x1, y1), (x2, y2) = desde, hasta
        girado = x1 == x2
        largo = round((y2 - y1) if girado else (x2 - x1), 4)
        # Girado 90°, el espesor crece hacia -X: se desplaza para que el eje quede centrado
        x, y = (x1 + GROSOR / 2, y1) if girado else (x1, y1 - GROSOR / 2)
        muro = self.m.create_entity(
            "IfcWall", GlobalId=self.guid(f"muro/{clave}"), Name=nombre or clave,
            ObjectPlacement=self._posicion(nivel, x, y, 0.0, girado),
            Representation=self._caja(largo, GROSOR, ALTO, "muro"), PredefinedType="SOLIDWALL",
        )
        if con_pset:
            self.propiedades(muro, "Pset_WallCommon", {"IsExternal": exterior, "LoadBearing": exterior})
        if asignar:
            self.ubicar(muro, nivel)
        return muro

    def vano(self, clase: str, clave: str, muro, nivel, desde: float, ancho: float, alto: float, base: float = 0.0):
        """Puerta o ventana: abre el muro y coloca la hoja en la abertura."""
        m = self.m
        abertura = m.create_entity(
            "IfcOpeningElement", GlobalId=self.guid(f"vano/{clave}"), Name=f"Vano {clave}",
            ObjectPlacement=self._posicion(muro, desde, -0.05, base),
            Representation=self._caja(ancho, GROSOR + 0.10, alto, None), PredefinedType="OPENING",
        )
        m.create_entity("IfcRelVoidsElement", GlobalId=self.guid(f"rel-vano/{clave}"), RelatingBuildingElement=muro, RelatedOpeningElement=abertura)
        hoja = m.create_entity(
            clase, GlobalId=self.guid(f"{clase}/{clave}"), Name=clave,
            ObjectPlacement=self._posicion(abertura, 0.0, 0.05 + GROSOR / 2 - 0.025, 0.0),
            Representation=self._caja(ancho, 0.05, alto, "puerta" if clase == "IfcDoor" else "ventana"),
            OverallHeight=alto, OverallWidth=ancho,
        )
        m.create_entity("IfcRelFillsElement", GlobalId=self.guid(f"rel-hoja/{clave}"), RelatingOpeningElement=abertura, RelatedBuildingElement=hoja)
        self.ubicar(hoja, nivel)
        return hoja

    def losa(self, clave: str, nivel, x: float, y: float, dx: float, dy: float, espesor: float, tipo: str):
        losa = self.m.create_entity(
            "IfcSlab", GlobalId=self.guid(f"losa/{clave}"), Name=clave,
            ObjectPlacement=self._posicion(nivel, x, y, -espesor),
            Representation=self._caja(dx, dy, espesor, "losa"), PredefinedType=tipo,
        )
        self.ubicar(losa, nivel)
        return losa

    def ambiente(self, clave: str, nivel, codigo: str, nombre: str, x: float, y: float, dx: float, dy: float, propiedades: dict):
        espacio = self.m.create_entity(
            "IfcSpace", GlobalId=self.guid(f"ambiente/{clave}"), Name=codigo, LongName=nombre,
            ObjectPlacement=self._posicion(nivel, x, y, 0.0),
            Representation=self._caja(dx, dy, ALTO - 0.20, "ambiente"),
            CompositionType="ELEMENT", PredefinedType="INTERNAL",
        )
        self._agregar(nivel, espacio)
        self._area(espacio, round(dx * dy, 2))
        if propiedades:
            self.propiedades(espacio, "CSTM_Ambiente", propiedades)
        return espacio

    def equipo(self, clase: str, codigo: str, descripcion: str, tipo: str, contenedor, x: float, y: float, medidas: tuple):
        equipo = self.m.create_entity(
            clase, GlobalId=self.guid(f"equipo/{codigo}"), Name=codigo, ObjectType=descripcion,
            ObjectPlacement=self._posicion(contenedor, x, y, 0.0),
            Representation=self._caja(*medidas, "equipo"), PredefinedType=tipo,
        )
        self.ubicar(equipo, contenedor)
        return equipo

    # ── Salida ───────────────────────────────────────────────────────

    def texto(self) -> str:
        for contenedor, elementos in self._contenidos.items():
            self.m.create_entity(
                "IfcRelContainedInSpatialStructure", GlobalId=self.guid(f"contiene/{contenedor}"),
                RelatedElements=elementos, RelatingStructure=self.m.by_id(contenedor),
            )
        self._contenidos.clear()
        # La cabecera lleva la hora y la versión de la librería: se fija para que el archivo sea reproducible
        return re.sub(
            r"FILE_NAME\(.*?\);",
            f"FILE_NAME('{self.archivo}','2026-12-22T12:00:00',('bim-lab'),(''),'IfcOpenShell','bim-lab make_samples.py','');",
            self.m.to_string(), count=1, flags=re.DOTALL,
        )


# ───────────────────────── LAB01: un módulo de cuatro muros ─────────────────────────


def lab01(archivo: str, cumple: bool) -> str:
    c = Constructor(archivo, "LAB01" if cumple else "Proyecto1")
    nivel = c.nivel("Nivel 01", 0.0)
    c.losa("Piso", nivel, -0.3, -0.3, 5.6, 4.6, 0.15, "FLOOR")
    sur = c.muro("MUR-001", nivel, (-0.1, 0.0), (5.1, 0.0), exterior=True)
    c.vano("IfcDoor", "PUE-001", sur, nivel, 2.0, 1.0, 2.1)
    if cumple:
        norte = c.muro("MUR-002", nivel, (-0.1, 4.0), (5.1, 4.0), exterior=True)
        c.muro("MUR-003", nivel, (0.0, 0.1), (0.0, 3.9), exterior=True)
        c.muro("MUR-004", nivel, (5.0, 0.1), (5.0, 3.9), exterior=True)
    else:
        # Un error distinto en cada muro
        norte = c.muro("MUR-002", nivel, (-0.1, 4.0), (5.1, 4.0), "MUR-001", exterior=True)                 # código repetido
        c.muro("MUR-003", nivel, (0.0, 0.1), (0.0, 3.9), "Muro básico:20 cm", exterior=True, con_pset=False)  # nombre y propiedades
        c.muro("MUR-004", nivel, (5.0, 0.1), (5.0, 3.9), exterior=True, asignar=False)                      # sin nivel
    c.vano("IfcWindow", "VEN-001", norte, nivel, 1.8, 1.6, 1.2, 1.0)
    return c.texto()


# ───────────────────────── CSTM: bloque asistencial ─────────────────────────

LARGO, FONDO, PASILLO = 24.0, 5.0, 2.4
SUR = [  # (código, ambiente, UPSS, gases medicinales, ancho entre ejes)
    ("AD-01", "Admisión", "Administración", False, 3.0),
    ("CE-06", "Sala de espera", "Consulta Externa", False, 7.0),
    ("CE-07", "Triaje", "Consulta Externa", False, 3.0),
    ("FA-01", "Dispensación de medicamentos", "Farmacia", False, 4.4),
    ("LB-01", "Laboratorio", "Ayuda al Diagnóstico", False, 4.0),
    ("SG-01", "Cuarto de limpieza", "Servicios Generales", False, 2.6),
]
NORTE = [
    ("CE-01", "Consultorio de medicina general", "Consulta Externa", False, 4.0),
    ("CE-02", "Consultorio de medicina general", "Consulta Externa", False, 4.0),
    ("CE-03", "Consultorio de obstetricia", "Consulta Externa", False, 4.4),
    ("CE-04", "Consultorio de odontología", "Consulta Externa", True, 4.4),
    ("CE-05", "Consultorio de psicología", "Consulta Externa", False, 3.6),
    ("UR-01", "Tópico de urgencias", "Urgencias y Emergencias", True, 3.6),
]
EQUIPOS = [  # (código, ambiente, clase, tipo, descripción, medidas)
    ("EQ-001", "CE-01", "IfcFurniture", "BED", "Camilla de examen", (0.7, 1.9, 0.75)),
    ("EQ-002", "CE-02", "IfcFurniture", "BED", "Camilla de examen", (0.7, 1.9, 0.75)),
    ("EQ-003", "CE-04", "IfcFurniture", "CHAIR", "Sillón dental", (0.8, 1.8, 0.9)),
    ("EQ-004", "UR-01", "IfcFurniture", "BED", "Camilla de tópico", (0.7, 1.9, 0.85)),
    ("EQ-005", "FA-01", "IfcElectricAppliance", "REFRIGERATOR", "Refrigeradora de medicamentos", (0.7, 0.7, 1.8)),
    ("EQ-006", "LB-01", "IfcFurniture", "TABLE", "Mesa de laboratorio", (2.4, 0.7, 0.9)),
    ("EQ-007", "AD-01", "IfcFurniture", "DESK", "Mostrador de admisión", (2.0, 0.6, 1.1)),
]


def cstm(archivo: str, cumple: bool) -> str:
    c = Constructor(archivo, "CSTM")
    nivel, azotea = c.nivel("Nivel 01", 0.0), c.nivel("Azotea", ALTO + 0.20)
    y1, y2, y3 = FONDO, FONDO + PASILLO, 2 * FONDO + PASILLO
    c.losa("Losa de piso", nivel, -0.3, -0.3, LARGO + 0.6, y3 + 0.6, 0.20, "FLOOR")
    c.losa("Losa de techo", azotea, -0.5, -0.5, LARGO + 1.0, y3 + 1.0, 0.20, "ROOF")

    numero = 0

    def muro(desde, hasta, **opciones):
        nonlocal numero
        numero += 1
        return c.muro(f"MUR-{numero:03d}", nivel, desde, hasta, **opciones)

    fachada_sur = muro((-0.1, 0.0), (LARGO + 0.1, 0.0), exterior=True)
    fachada_norte = muro((-0.1, y3), (LARGO + 0.1, y3), exterior=True)
    oeste = muro((0.0, 0.1), (0.0, y3 - 0.1), exterior=True)
    este = muro((LARGO, 0.1), (LARGO, y3 - 0.1), exterior=True, con_pset=cumple)  # Error: sin Pset_WallCommon
    pasillo_sur = muro((0.1, y1), (LARGO - 0.1, y1))
    pasillo_norte = muro((0.1, y2), (LARGO - 0.1, y2))

    puertas = ventanas = 0
    ambientes: dict[str, ifcopenshell.entity_instance] = {}

    def fila(lista, y0: float, y_ini: float, interior, fachada) -> None:
        """Una banda de ambientes: tabiques, puerta al pasillo y ventana a la fachada."""
        nonlocal puertas, ventanas
        x = 0.0
        anchos = {codigo: ancho for codigo, _, _, _, ancho in lista}
        if not cumple and "CE-07" in anchos:
            anchos["CE-07"], anchos["CE-06"] = 1.8, 8.2  # Error: el triaje queda por debajo del área del programa
        for codigo, nombre, upss, gases, _ in lista:
            ancho = anchos[codigo]
            propiedades = {"UPSS": upss, "GasesMedicinales": gases}
            visible = codigo
            if not cumple:
                if codigo == "CE-02":
                    visible = "CE-01"                              # Error: código de ambiente repetido
                elif codigo == "CE-05":
                    nombre = "Consultorio de nutrición"            # Error: falta psicología, que pide el programa
                elif codigo == "SG-01":
                    propiedades = {"GasesMedicinales": gases}      # Error: ambiente sin UPSS
                elif codigo == "UR-01":
                    propiedades = {"UPSS": upss}                   # Error: no dice si lleva gases medicinales
            ambientes[codigo] = c.ambiente(
                codigo, nivel, visible, nombre, x + 0.1, y0 + 0.1, round(ancho - GROSOR, 4), FONDO - GROSOR, propiedades
            )
            puertas += 1
            # Error: dos puertas de 0.90 m. Bastaba con la A.120 de 2019; la vigente (2023) pide 1.00 m
            hoja = 0.90 if not cumple and codigo in ("CE-03", "LB-01") else 1.00
            c.vano("IfcDoor", f"PUE-{puertas:03d}", interior, nivel, round(x + 0.3, 4), hoja, 2.10)
            ventanas += 1
            c.vano("IfcWindow", f"VEN-{ventanas:03d}", fachada, nivel, round(x + ancho / 2 - 0.45, 4), 1.10, 1.20, 1.00)
            x = round(x + ancho, 4)
            if x < LARGO - 0.01:
                # Error: un tabique que no está asignado a ningún nivel
                muro((x, y_ini), (x, round(y_ini + FONDO - GROSOR, 4)), asignar=cumple or codigo != "CE-04")

    fila(SUR, 0.0, 0.1, pasillo_sur, fachada_sur)
    fila(NORTE, y2, y2 + 0.1, pasillo_norte, fachada_norte)

    c.ambiente("CI-01", nivel, "CI-01", "Corredor", 0.1, y1 + 0.1, LARGO - GROSOR, PASILLO - GROSOR,
               {"UPSS": "Servicios Generales", "GasesMedicinales": False})
    c.vano("IfcDoor", "PUE-013", fachada_sur, nivel, 7.6, 1.80, 2.10)       # Ingreso principal, por la sala de espera
    c.vano("IfcDoor", "PUE-014", oeste, nivel, y1 + 0.5, 1.20, 2.10)
    c.vano("IfcDoor", "PUE-015", este, nivel, y1 + 0.5, 1.20, 2.10)

    for codigo, ambiente, clase, tipo, descripcion, medidas in EQUIPOS:
        # Error: la refrigeradora está en el nivel, no en la farmacia
        suelta = not cumple and codigo == "EQ-005"
        x, y = (14.6, 0.6) if suelta else (0.4, 0.5)
        c.equipo(clase, codigo, descripcion, tipo, nivel if suelta else ambientes[ambiente], x, y, medidas)
    return c.texto()


MODELOS = {
    "samples/LAB01-STZ-ZZ-01-M3-A-0001.ifc": (lab01, True),
    "samples/modelo_final_v2.ifc": (lab01, False),
    "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0001.ifc": (cstm, True),
    "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0002.ifc": (cstm, False),
}


def main() -> int:
    parser = argparse.ArgumentParser(description="Genera los modelos IFC de prueba")
    parser.add_argument("--check", action="store_true", help="Solo comprobar que los modelos versionados están al día")
    args = parser.parse_args()

    desfasados = []
    for ruta, (funcion, cumple) in MODELOS.items():
        destino = Path(ruta)
        nuevo = funcion(destino.name, cumple).replace("\r\n", "\n")
        if args.check:
            actual = destino.read_text(encoding="utf-8").replace("\r\n", "\n") if destino.exists() else ""
            if actual != nuevo:
                desfasados.append(ruta)
            continue
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_text(nuevo, encoding="utf-8", newline="\n")
        print(f"Generado: {ruta}")

    if desfasados:
        print("DESACTUALIZADO: " + ", ".join(desfasados) + ". Regenera con: python scripts/make_samples.py", file=sys.stderr)
        return 1
    if args.check:
        print("OK: los modelos de prueba están al día")
    return 0


if __name__ == "__main__":
    sys.exit(main())
