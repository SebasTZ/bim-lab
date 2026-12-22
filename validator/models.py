"""Estructuras de datos compartidas por todos los chequeos del validador."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from pathlib import Path

# La consola y los resúmenes muestran solo las primeras. `issues` las lleva todas.
MAX_DETAILS = 10


@dataclass
class Issue:
    """Una observación concreta. Si nace de un elemento, lleva su GlobalId.

    El GlobalId permite seguir la misma observación entre revisiones, ubicarla
    en el visor 3D y exportarla a BCF. Las observaciones del archivo o del
    modelo completo (nomenclatura, ambientes que faltan) no lo tienen.
    """

    message: str               # Qué está mal, en una línea
    requirement: str = ""      # Qué se exigía. Es estable entre revisiones: sirve de clave
    guid: str | None = None
    ifc_class: str | None = None
    name: str | None = None
    storey: str | None = None

    @property
    def text(self) -> str:
        if not self.guid:
            return self.message
        lugar = f" · {self.storey}" if self.storey else ""
        return f"{self.ifc_class} '{self.name or '-'}' [{self.guid}]{lugar}: {self.message}"


@dataclass
class CheckResult:
    """Resultado de una regla individual."""

    code: str            # Ej. "N01", "R04"
    name: str            # Descripción corta de la regla
    passed: bool
    source: str          # "contenedor", "ids" o "coherencia"
    applicable: int = 0  # Elementos evaluados (no aplica a las reglas del contenedor)
    failed: int = 0      # Elementos que no cumplen
    issues: list[Issue] = field(default_factory=list)
    trace: str | None = None   # A qué necesidad de la entidad responde
    basis: str | None = None   # De dónde sale la regla y su clase (NORMATIVO, PROPUESTA, DIDACTICO)
    fix: str | None = None     # Cómo corregirlo

    @property
    def not_applicable(self) -> bool:
        """La regla se cumple solo porque el modelo no trae ningún elemento que evaluar."""
        return self.passed and self.source != "contenedor" and self.applicable == 0

    @property
    def details(self) -> list[str]:
        """Primeras observaciones en texto, para mostrar en pantalla."""
        textos = [i.text for i in self.issues[:MAX_DETAILS]]
        if len(self.issues) > MAX_DETAILS:
            textos.append(f"... y {len(self.issues) - MAX_DETAILS} observación(es) más")
        return textos

    def to_dict(self) -> dict:
        return {
            **asdict(self),
            "details": self.details,
            "not_applicable": self.not_applicable,
        }


@dataclass
class AuditReport:
    """Reporte de auditoría de un archivo entregable."""

    file: Path
    schema: str | None
    checks: list[CheckResult] = field(default_factory=list)
    sha256: str | None = None        # Huella del archivo auditado: prueba qué versión se revisó
    project_guid: str | None = None  # GlobalId del IfcProject: reconoce al modelo aunque lo renombren
    project_name: str | None = None
    authoring: str | None = None     # Software que exportó el IFC
    elements: int = 0                # Elementos físicos del modelo

    @property
    def passed(self) -> bool:
        return all(c.passed for c in self.checks)

    def to_dict(self) -> dict:
        return {
            "file": self.file.name,
            "sha256": self.sha256,
            "schema": self.schema,
            "project_guid": self.project_guid,
            "project_name": self.project_name,
            "authoring": self.authoring,
            "elements": self.elements,
            "verdict": "PASS" if self.passed else "FAIL",
            "checks": [c.to_dict() for c in self.checks],
        }
