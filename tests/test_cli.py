"""La línea de comandos: archivos que escribe y códigos de salida (los usa la CI)."""
from __future__ import annotations

import json
import subprocess
import sys

import pytest

from conftest import RAIZ


def validador(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, "-m", "validator", *args], cwd=RAIZ, capture_output=True, text=True, encoding="utf-8")


CSTM = ("--config", "proyectos/CSTM.toml")
BUENO, MALO = "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0001.ifc", "samples/cstm/CSTM-CONS-B01-ZZ-M3-A-0002.ifc"


@pytest.mark.parametrize(
    "args, codigo",
    [
        ((BUENO, *CSTM), 0),
        ((MALO, *CSTM), 1),
        ((BUENO, *CSTM, "--hito", "H-03"), 0),
        ((BUENO, *CSTM, "--hito", "H-04"), 1),   # Aprobado, pero faltan los modelos del hito
        ((BUENO, *CSTM, "--hito", "H-99"), 2),
        ((BUENO, "--hito", "H-03"), 2),          # LAB01 no declara un MIDP
        (("no-existe.ifc",), 2),
        ((BUENO, "--config", "no-existe.toml"), 2),
        ((BUENO, "--ids", "no-existe.ids"), 2),
    ],
)
def test_codigos_de_salida(args, codigo):
    fin = validador(*args)
    assert fin.returncode == codigo, fin.stdout + fin.stderr


def test_escribe_todos_los_informes_y_compara(tmp_path):
    rutas = {ext: str(tmp_path / f"rev1.{ext}") for ext in ("json", "html", "xlsx", "bcfzip")}
    fin = validador(MALO, *CSTM, "--json", rutas["json"], "--html", rutas["html"], "--excel", rutas["xlsx"], "--bcf", rutas["bcfzip"])
    assert fin.returncode == 1 and all((tmp_path / f"rev1.{ext}").stat().st_size > 0 for ext in rutas)
    assert json.loads((tmp_path / "rev1.json").read_text(encoding="utf-8"))["format"] == 2

    fin = validador(MALO, *CSTM, "--comparar", rutas["json"])
    assert "0 cerrada(s), 12 persistente(s), 0 nueva(s)" in fin.stdout


def test_un_ids_ajeno_no_arrastra_las_reglas_del_proyecto():
    fin = validador(BUENO, *CSTM, "--ids", "ids/LAB01-requisitos-minimos.ids", "--sin-nombre")
    assert "Capa 3" not in fin.stdout and "N01" not in fin.stdout and "N02" not in fin.stdout
