# bim-lab · Validador automático de entregables BIM

[![Pruebas](https://github.com/SebasTZ/bim-lab/actions/workflows/pruebas.yml/badge.svg)](https://github.com/SebasTZ/bim-lab/actions/workflows/pruebas.yml)

Laboratorio openBIM para aplicar la gestión de la información de **ISO 19650** y el **Plan BIM Perú** desde la ingeniería de sistemas: arquitectura de datos, automatización y control de versiones.

Audita un modelo `.ifc` y emite un veredicto **APROBADO / RECHAZADO** con cada elemento observado, la regla que incumple, de dónde sale esa regla y cómo corregirlo. Funciona en la terminal y en el navegador, con el mismo código: **[bim.sebastz.com](https://bim.sebastz.com)**.

---

## El problema

Cuando una entidad pública contrata un proyecto con BIM, define *qué información* necesita recibir y en qué forma. Revisar a mano cada modelo entregado es lento, inconsistente y difícil de auditar.

Este validador convierte esos requisitos en **reglas ejecutables** y sirve a los dos lados del proceso, según los roles de ISO 19650:

| Rol | Quién es | Cómo usa el validador |
|---|---|---|
| **Parte que designa** | La entidad contratante (p. ej. un Gobierno Regional) | Compuerta de aceptación: decide si un entregable se acepta o se observa |
| **Parte designada** | El consultor o contratista | Autoverificación antes de entregar, para evitar observaciones |

## Cómo funciona

La validación ocurre en tres capas. El estándar **IDS** (Information Delivery Specification, de buildingSMART) revisa cada elemento por separado: no ve el nombre del archivo, no compara unos elementos con otros y no convierte unidades. Lo que IDS no alcanza se resuelve antes y después, en Python.

```
              ┌────────────────────────────────────────────────────────────┐
modelo.ifc ─▶ │ Capa 1 · Contenedor (Python)                               │
              │   N01  Nomenclatura del archivo (ISO 19650)                │
              │   N02  Estaba previsto en el MIDP, en el formato acordado  │
              │   E01  Es un IFC legible y completo                        │
              │   E02  Cada GlobalId es único                              │
              ├────────────────────────────────────────────────────────────┤
              │ Capa 2 · Contenido (IDS + ifctester)                       │
              │   Clases, atributos, propiedades y ubicación en el edificio│
              ├────────────────────────────────────────────────────────────┤
              │ Capa 3 · Coherencia del modelo (Python)                    │
              │   Códigos repetidos, programa arquitectónico, medidas      │
              └────────────────────────────────────────────────────────────┘
                                          │
                  Consola · JSON · HTML/PDF · Excel · BCF 2.1
```

La regla N02 solo se activa si el proyecto declara un MIDP.

- **Las reglas son datos, no código.** La nomenclatura y los requisitos viven en archivos TOML. La matriz de requisitos genera el `.ids` y declara también las reglas de la capa 3. Todo se versiona en Git: cambiar una regla no requiere tocar Python.
- **Cada regla es trazable.** Un FAIL indica a qué necesidad de la entidad responde, su fuente, su clase (`NORMATIVO`, `DIDACTICO` o `PROPUESTA`) y cómo corregirlo.
- **Lo que una máquina no puede verificar se dice.** Los requisitos marcados como revisión manual aparecen en el informe como pendientes de una persona; nunca cuentan como aprobados.
- **Cada observación apunta a un elemento.** Se guardan todas, con su `GlobalId`, para ubicarlas en el software de modelado y para saber en la siguiente revisión cuáles se cerraron.
- **Un IDS escrito para IFC4 rechaza un modelo IFC2X3** en lugar de dejarlo pasar en silencio, y un archivo dañado se reporta sin detener la auditoría de los demás.

## Inicio rápido

Requisitos: Python 3.11 o superior.

**Windows (PowerShell)**

```powershell
git clone https://github.com/SebasTZ/bim-lab.git
cd bim-lab
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**Linux / macOS**

```bash
git clone https://github.com/SebasTZ/bim-lab.git
cd bim-lab
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Los modelos de prueba vienen en el repositorio. Audítalos:

```bash
# Laboratorio base: un modelo que cumple y uno con errores
python -m validator samples

# Caso de estudio: Centro de Salud I-4, con su MIDP e informe imprimible
python -m validator samples/cstm --config proyectos/CSTM.toml --hito H-03 --html reports/informe.html
```

## Uso

```
python -m validator RUTA [RUTA ...] [opciones]
```

| Argumento | Descripción |
|---|---|
| `RUTA` | Uno o más archivos `.ifc`, o carpetas (se auditan sus `.ifc`, sin entrar en subcarpetas) |
| `--config` | Reglas del proyecto. Por defecto, `lab.toml` |
| `--ids` | Aplica otro `.ids`. Omite la capa 3 y el MIDP, que son propios de cada proyecto |
| `--sin-nombre` | No revisa la nomenclatura del archivo (N01). Útil para explorar modelos de terceros |
| `--hito` | Comprueba que llegaron todos los modelos que el MIDP programa para ese hito (p. ej. `H-03`) |
| `--json` | Guarda el reporte completo en JSON |
| `--html` | Informe técnico HTML autocontenido, listo para imprimir o guardar como PDF (A4) |
| `--excel` | Libro `.xlsx` con el resumen, las observaciones y el detalle por regla |
| `--bcf` | Observaciones en BCF 2.1 (`.bcfzip`). Cada regla incumplida es una incidencia con sus elementos |
| `--comparar` | Compara el lote con un reporte `--json` previo, elemento por elemento: observaciones cerradas, persistentes y nuevas |
| `--titulo` | Título de los informes HTML y Excel |
| `--workers` | Procesos en paralelo para carpetas con varios `.ifc` (`0` automático según CPU; `1` secuencial) |

**Códigos de salida**, pensados para integración continua o hooks de Git:

| Código | Significado |
|---|---|
| `0` | Todos los entregables aprobados y, con `--hito`, ninguno ausente |
| `1` | Al menos un entregable rechazado o faltante |
| `2` | Error de uso o de configuración |

### Ejemplo de salida

```
────────────────────────────────────────────────────────────────────────
AUDITORÍA: modelo_final_v2.ifc
Esquema IFC: IFC4 · 7 elementos
────────────────────────────────────────────────────────────────────────
Capa 1 · Contenedor
  [FAIL] N01  Nomenclatura ISO 19650 del archivo
         • Se esperaban 7 campos (proyecto-originador-volumen-nivel-tipo-rol-numero), se encontraron 1 en 'modelo_final_v2'
         ↳ Cómo corregir: Renombre el archivo con el convenio del proyecto: proyecto-originador-volumen-nivel-tipo-rol-numero.ifc
  [PASS] E01  Archivo IFC legible y completo
  [PASS] E02  Identificadores (GlobalId) únicos
Capa 2 · Contenido (IDS)
  …
  [FAIL] R06  Elementos asignados a un nivel  (6/7)
         • IfcWall 'MUR-004' [2LyqfsTTvTpOi3fihIBvQd]: No está asignado a ningún IfcBuildingStorey
         ↳ Responde a PIR-02: ¿En qué nivel del edificio está cada elemento?
         ↳ Fuente: Ejemplo del laboratorio (DIDACTICO)
         ↳ Cómo corregir: Asigne el elemento a su nivel de referencia. Si está en el proyecto o en el edificio, no se puede metrar por piso.
Capa 3 · Coherencia del modelo
  [FAIL] R07  Códigos de muro sin repetir  (2/4)
         • IfcWall 'MUR-001' [3fLTblbbzSCxuftTfExE4S] · Nivel 01: El código 'MUR-001' se repite: también lo usa 1 elemento más
         • IfcWall 'MUR-001' [3107wxik5NufXSSRp2r$5F] · Nivel 01: El código 'MUR-001' se repite: también lo usa 1 elemento más
  …
────────────────────────────────────────────────────────────────────────
ENTREGABLE RECHAZADO  4/10 reglas cumplidas
```

## De la necesidad a la regla verificable

ISO 19650 encadena los requisitos de información: la entidad parte de sus necesidades como organización (OIR) y como propietaria del activo (AIR), las concreta para el proyecto (PIR) y, en cada contratación, las traduce en requisitos de intercambio (EIR). IDS es la forma verificable por máquina de una parte del EIR.

```
Necesidad de la entidad (PIR)  →  Requisito de intercambio (EIR)  →  Regla verificable (IDS)
"¿Qué muros son portantes?"       Todo muro declara LoadBearing      Pset_WallCommon.LoadBearing
```

La fuente maestra es la matriz de `requisitos/`. Cada necesidad se escribe como la pregunta que la entidad necesita responder para decidir. Cada requisito declara a qué necesidad responde y **quién lo verifica**:

| `capa` | Quién lo verifica | Ejemplo |
|---|---|---|
| `ids` (por defecto) | El `.ids` que se genera desde la matriz | Todo ambiente declara su UPSS |
| `coherencia` | La capa 3, con uno de sus controles: `valor_unico`, `medida_minima` o `programa` | Ningún código de ambiente se repite |
| `manual` | Una persona. Sale en el informe como pendiente | La distribución fue validada por el área usuaria |

El `.ids` es un **derivado**: no se edita a mano. Es válido contra el esquema XSD oficial de IDS 1.0.

```bash
python scripts/generar_ids.py requisitos/CSTM-requisitos.toml          # regenera el .ids
python scripts/generar_ids.py requisitos/CSTM-requisitos.toml --check  # falla si el .ids no está al día
```

Antes de generar, la matriz se valida: ids duplicados, campos faltantes, clases IFC que no existen, patrones mal escritos, requisitos que apuntan a una necesidad inexistente y necesidades que ningún requisito responde. Si el `.ids` no coincide con su matriz, el validador no audita y dice cómo actualizarlo: así ningún requisito nuevo queda sin revisar.

### Importar los formatos del Plan BIM Perú

Si la entidad ya llenó las plantillas oficiales del MEF, no hace falta transcribirlas:

```bash
python scripts/importar_mef.py midp Formato-08.xlsx --salida requisitos/MI-midp.toml        # MIDP o TIDP (N° 08 y N° 09)
python scripts/importar_mef.py eir  Formato-04.xlsx --salida requisitos/MI-requisitos.toml  # EIR (N° 04)
python scripts/importar_mef.py pir  Formato-03.xlsx --salida requisitos/MI-requisitos.toml  # PIR (N° 03)
```

El MIDP queda listo para la regla N02 y la opción `--hito`. El EIR y el PIR generan un **borrador**: cada requisito entra como revisión manual hasta que alguien defina qué clase IFC y qué propiedad lo verifican. Las plantillas se descargan de [mef.gob.pe/planbimperu](https://mef.gob.pe/planbimperu/recursosbim.html); no se incluyen aquí.

## Reglas incluidas

Cada proyecto tiene su archivo de configuración, su matriz y su `.ids`. Los códigos son de ejemplo: en un proyecto real salen del estándar de información y del Plan de Ejecución BIM (BEP).

La nomenclatura sigue los campos de ISO 19650-2, con el Anexo Nacional del Reino Unido como referencia. Cada campo se valida con una expresión regular:

```
Proyecto-Originador-Volumen-Nivel-Tipo-Rol-Número
  LAB01 -   STZ    -   ZZ  -  01 - M3 - A - 0001 .ifc
```

### LAB01 · Laboratorio base (`lab.toml`)

> **Reglas didácticas.** No provienen de un EIR real ni de una norma.

| Código | Regla | Cómo se verifica |
|---|---|---|
| R01 | El `IfcProject` lleva el código del proyecto (`LAB01`) | IDS · atributo con valor exacto |
| R02 | Existe al menos un `IfcBuildingStorey`, y todos tienen nombre | IDS · presencia de clase + atributo |
| R03 | Existen muros, y todos se nombran `MUR-###` | IDS · presencia de clase + patrón |
| R04 | Todo `IfcWall` declara `Pset_WallCommon.IsExternal` y `LoadBearing` | IDS · propiedades con tipo de dato |
| R05 | Todo nivel declara su elevación | IDS · atributo obligatorio |
| R06 | Todo elemento constructivo está asignado a un nivel | IDS · `partOf` |
| R07 | Ningún código de muro se repite | Coherencia · `valor_unico` |

### CSTM · Centro de Salud I-4 Tingo María (`proyectos/CSTM.toml`)

> **Caso ficticio.** Las reglas de clase `PROPUESTA` son criterios del caso, no una exigencia oficial. Solo R11 aplica una norma, y cita cuál.

| Código | Regla | Clase | Cómo se verifica |
|---|---|---|---|
| R01 | Código de proyecto `CSTM` | PROPUESTA | IDS |
| R02 · R03 | Cada ambiente declara código, nombre, UPSS y área útil | PROPUESTA | IDS |
| R04 | Ningún código de ambiente se repite | PROPUESTA | Coherencia · `valor_unico` |
| R05 | Están todos los ambientes del programa arquitectónico, con su área | PROPUESTA | Coherencia · `programa` |
| R06 – R08 | Niveles con nombre y elevación; elementos y ambientes asignados a su nivel | PROPUESTA | IDS |
| R09 | Cada ambiente indica si lleva gases medicinales | PROPUESTA | IDS |
| R10 | Cada equipo está codificado y dentro de un ambiente | PROPUESTA | IDS |
| R11 | Vano de puertas de 1.00 m o más (RNE, Norma Técnica A.120) | NORMATIVO | Coherencia · `medida_minima` |
| R12 | Muros exteriores y portantes identificados | PROPUESTA | IDS |
| R13 · R14 | Distribución validada por el área usuaria; equipamiento conciliado | PROPUESTA | Revisión manual |

### Usarlo en otro proyecto

1. Copia `proyectos/CSTM.toml` y ajusta los campos y códigos de la nomenclatura.
2. Escribe la matriz en `requisitos/`, o impórtala del Formato N° 04 y completa el borrador.
3. Genera el `.ids` con `scripts/generar_ids.py`.
4. Audita con `--config proyectos/MI-PROYECTO.toml`.

## Versión web: teoría, práctica y laboratorio

La carpeta `web/` publica **[bim.sebastz.com](https://bim.sebastz.com)**, un sitio estático (Astro + Vue + MDX) organizado alrededor de las **8 actividades de ISO 19650-2 (5.1 a 5.8)**, con el Centro de Salud ficticio como caso transversal. El código de `validator/` corre **dentro del navegador** con [Pyodide](https://pyodide.org) y la compilación WebAssembly de IfcOpenShell: no hay servidor, y los modelos que se abren nunca salen del equipo de quien los audita.

Cada actividad incluye **Teoría** (con interruptor Entidad / Proveedor y fuentes oficiales), **Práctica** (ejercicios con corrección inmediata) y **Laboratorio**:

| Actividad ISO 19650-2 | Laboratorio en el navegador |
|---|---|
| **5.1 Evaluación y necesidad** | Editor de la matriz PIR: necesidades como preguntas trazables a hitos y UPSS, con salida TOML |
| **5.2 Invitación a licitar** | De la matriz al `.ids`, desde el caso, una matriz propia o los formatos PIR y EIR del MEF. Decide quién verifica cada requisito y prueba el resultado contra los modelos de ejemplo |
| **5.3 Respuesta a la licitación** | Constructor de Pre-BEP (respuesta punto por punto al EIR), matriz CCA y registro de riesgos |
| **5.4 Nombramiento** | Confirmación del BEP y vistas TIDP/MIDP, con los 29 entregables del caso o importadas del Formato N° 08 |
| **5.5 Movilización** | Probador de la convención de nombres y prueba piloto IFC + IDS |
| **5.6 Producción colaborativa** | Validador en tres capas con visor 3D, informes, BCF y comparación entre revisiones. Caso guiado: corregir un modelo de Revit hasta aprobarlo. Simulador de estados del CDE |
| **5.7 Entrega del modelo** | Compuerta de la entidad: qué llegó del hito, qué cumple y qué falta verificar en persona. Emite el acta para firmar |
| **5.8 Cierre del proyecto** | Archivo del PIM, transferencia al AIM, KPIs calculados con las revisiones de 5.7 y lecciones aprendidas |

El **visor 3D** (web-ifc + three.js) pinta de rojo los elementos observados y los encuadra. El BCF que se descarga de la web lleva además una captura y la cámara de cada observación.

El módulo aplicado **PMO-BIM** (`/pmo-gorehco`) lleva la metodología al gobierno de una cartera de 12 inversiones con el ciclo Invierte.pe. **Los nombres y códigos de sus inversiones son ficticios**: es un ejercicio, no información oficial.

```bash
cd web
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # sitio estático en web/dist
pnpm prueba     # recorre el laboratorio en Chrome (requiere pnpm build)
```

`scripts/preparar-motor.mjs` se ejecuta en cada build: descarga las ruedas de Python y el modelo del caso guiado, los verifica con su SHA-256 y empaqueta `validator/`, las matrices y los modelos de ejemplo. Nada de eso se versiona en Git.

**Despliegue en Vercel:** importar el repositorio y fijar *Root Directory* en `web`. El build necesita leer las carpetas hermanas (`../validator`, `../requisitos`…), que Vercel incluye por defecto.

**Versiones:** la web usa IfcOpenShell e ifctester 0.8.5, la última compilación para el navegador publicada por IfcOpenShell. La CLI usa la de `requirements.txt`. Las pruebas corren con las dos.

## Pruebas

```bash
pip install -r requirements-dev.txt
python scripts/descargar_modelos.py   # modelos reales y esquemas oficiales de BCF, verificados con SHA-256
pytest
```

GitHub Actions las ejecuta en cada `push` y en cada pull request:

- **Motor**, en Linux y Windows, con la versión de IfcOpenShell de la CLI y con la del navegador: casos que deben rechazarse, comparación entre revisiones, MIDP, informes, importación de formatos del MEF y BCF contra sus esquemas oficiales.
- **Web**, en un Chrome real: los veredictos deben ser los mismos que los de la CLI (`tests/esperado.json` es la referencia de ambas), el visor debe abrir el elemento observado y el caso guiado debe terminar aprobado.

## Estructura del proyecto

```
bim-lab/
├── lab.toml              # Reglas del laboratorio base (LAB01)
├── proyectos/            # Reglas de otros proyectos (CSTM)
├── requisitos/           # Fuente maestra: matrices de requisitos y MIDP
├── ids/                  # IDS 1.0 generados desde las matrices (derivados)
├── samples/              # Modelos IFC de prueba: por proyecto, uno que cumple y uno con errores
├── referencias/          # Registro de modelos de terceros: URL, licencia y SHA-256
├── scripts/
│   ├── generar_ids.py        # Genera y comprueba el .ids desde la matriz
│   ├── importar_mef.py       # Formatos oficiales del MEF → TOML
│   ├── make_samples.py       # Genera los modelos de prueba con IfcOpenShell
│   └── descargar_modelos.py  # Descarga y verifica los modelos de terceros
├── validator/
│   ├── __main__.py           # CLI
│   ├── audit.py              # Orquestador de las tres capas
│   ├── naming.py · midp.py   # Capa 1: nomenclatura y plan de entregas
│   ├── ids_check.py          # Capa 2: ejecución del IDS con ifctester
│   ├── coherencia.py         # Capa 3: reglas que miran el conjunto del modelo
│   ├── comparacion.py        # Observaciones cerradas, persistentes y nuevas
│   ├── ids_builder.py        # Matriz → IDS
│   ├── mef.py                # Lectura de los formatos del MEF
│   └── console.py · reporters.py · bcf.py   # Salidas
├── tests/                # Pruebas del motor y veredictos esperados
└── web/                  # Sitio y laboratorio en el navegador
```

## Contexto: BIM en la inversión pública peruana

La Resolución Directoral N° 0007-2025-EF/63.01 de la DGPMI del MEF aprueba el listado de 14 tipologías de proyectos del Gobierno Nacional y de los gobiernos regionales que se desarrollarán aplicando BIM. Su artículo 3, que establece la obligatoriedad, entra en vigor a los 12 meses de su publicación (agosto de 2026). La obligación alcanza las fases de Formulación y Evaluación y de Ejecución, esta última desde la elaboración del expediente técnico o documento equivalente.

Este laboratorio busca entender esa adopción desde la ingeniería de sistemas: cómo un requisito de información se vuelve verificable, auditable y automatizable.

### Fuentes oficiales

| Fuente | Emisor | Uso en este repositorio | Consulta |
|---|---|---|---|
| [RD N° 0007-2025-EF/63.01 (nota oficial)](https://mef.gob.pe/planbimperu/novedadesbim/novedad-20250813.html) | MEF · Plan BIM Perú | Tipologías y obligatoriedad de BIM | 2026-11-05 |
| [Plazos de adopción para Gobierno Nacional y GORE](https://mef.gob.pe/planbimperu/novedadesbim/novedad-20250902-2.html) | MEF · Plan BIM Perú | Fases y plazos de aplicación | 2026-11-05 |
| [Recursos BIM: Guía Nacional BIM y plantillas](https://mef.gob.pe/planbimperu/recursosbim.html) | MEF · Plan BIM Perú | Marco de gestión de información y formatos PIR, EIR, MIDP y TIDP | 2026-12-22 |
| [Norma Técnica A.120 (RM N° 075-2023-VIVIENDA)](https://cdn.www.gob.pe/uploads/document/file/4175227/46%20A.120%20ACCESIBILIDAD%20UNIVERSAL%20EN%20EDIFICACIONES%20-%20RM%20N%C2%B0%20075-2023-VIVIENDA.pdf) | Ministerio de Vivienda · RNE | Ancho de vano de puertas (CSTM R11) | 2026-12-22 |
| NTS N° 113-MINSA/DGIEM-V.01 | Ministerio de Salud | Programa arquitectónico de referencia del caso CSTM | 2026-12-22 |
| ISO 19650-1 e ISO 19650-2 | ISO · INACAL | Procesos de entrega y estados del CDE. Norma de pago: se cita, no se reproduce | — |

Este repositorio no reproduce el texto de las normas. Ante cualquier discrepancia, prevalece la fuente oficial.

## Limitaciones conocidas

- **Aprobar no es revisar el diseño.** El validador comprueba que la información esté y sea coherente. No evalúa si el proyecto está bien diseñado ni detecta interferencias entre especialidades.
- **Una sola regla normativa.** R11 mide el vano que declara la puerta. No reemplaza la revisión completa de accesibilidad ni de ninguna otra norma.
- **El importador del MEF se probó con libros que reproducen la estructura del instructivo**, no con un formato oficial lleno por una entidad. Si el tuyo no se reconoce, el mensaje dice qué encabezados busca.
- **El BCF de la CLI no lleva captura ni cámara.** El de la web sí. Revit y Navisworks necesitan un complemento para abrir BCF.
- **ifctester no lee el atributo `identifier`** de las especificaciones IDS. El código de cada regla se toma del inicio de su nombre (`"R04 - ..."`).
- **Los modelos de `samples/` se generan por código.** Para ver incumplimientos de software de autoría, usa los de `referencias/`: un dúplex de Revit y una escena de SketchUp.

## Hoja de ruta

- [x] **Etapa 1:** validación de entregables (nomenclatura + IDS)
- [x] **Etapa 2:** cadena de requisitos trazable (PIR → EIR → IDS) con matriz como fuente maestra
- [x] **Etapa 3:** auditar modelos exportados desde software de autoría, con visor 3D y BCF
- [x] **Etapa 4:** pruebas automáticas e integración continua
- [ ] **Etapa 2b:** validar el importador con formatos del MEF llenados por una entidad
- [ ] **Etapa 5:** versionado y líneas base de la información con Git (tags y releases) y su relación con un CDE institucional
- [ ] **Etapa 6:** microservicio (API + Docker)

## Versionado y CDE

Este repositorio **no se declara como Entorno de Datos Común (CDE)**. El CDE es el sistema institucional donde la información cambia de estado (en progreso, compartido, publicado, archivado). Git cumple otro papel: conserva el historial y fija líneas base.

- El trabajo vigente vive en rutas y nombres estables. No se crean carpetas por estado ni archivos `final`, `final2` o con fecha.
- Las versiones siguen versionado semántico: `0.x` para borradores y `1.0.0` para la primera línea base aprobada.
- Cada línea base se marca con un tag anotado (por ejemplo, `v0.1.0`) y una release.

## Tecnologías

- [IfcOpenShell](https://ifcopenshell.org/): lectura y generación de modelos IFC
- [IfcTester](https://pypi.org/project/ifctester/): ejecución de especificaciones IDS
- [IDS 1.0](https://github.com/buildingSMART/IDS) y [BCF 2.1](https://github.com/buildingSMART/BCF-XML) de buildingSMART International
- [web-ifc](https://github.com/ThatOpen/engine_web-ifc) y [three.js](https://threejs.org/): visor 3D en el navegador

Los modelos de terceros se usan sin modificar y bajo su licencia (CC BY 4.0); su atribución está en `referencias/modelos-externos.toml`.

## Autor

**Juan Sebastian Trujillo Zevallos**, Ingeniero de Sistemas · [sebastz.com](https://sebastz.com) · [GitHub](https://github.com/SebasTZ)
