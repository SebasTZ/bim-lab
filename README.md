# bim-lab · Validador automático de entregables BIM

Laboratorio openBIM para aplicar la gestión de la información de **ISO 19650** y el **Plan BIM Perú** desde la ingeniería de sistemas: arquitectura de datos, automatización y control de versiones.

**Proyecto 1:** un validador que audita un modelo `.ifc` y emite un veredicto **APROBADO / RECHAZADO** con el detalle de cada incumplimiento.

---

## El problema

Cuando una entidad pública contrata un proyecto con BIM, define *qué información* necesita recibir y en qué forma. Revisar a mano cada modelo entregado es lento, inconsistente y difícil de auditar.

Este validador convierte esos requisitos en **reglas ejecutables** y sirve a los dos lados del proceso, según los roles de ISO 19650:

| Rol | Quién es | Cómo usa el validador |
|---|---|---|
| **Parte que designa** | La entidad contratante (p. ej. un Gobierno Regional) | Compuerta de aceptación: decide si un entregable se acepta o se observa |
| **Parte designada** | El consultor o contratista | Autoverificación antes de entregar, para evitar observaciones |

## Cómo funciona

La validación ocurre en dos capas, porque el estándar **IDS** (Information Delivery Specification, de buildingSMART) solo describe el *contenido* del modelo y no puede evaluar el archivo en sí.

```
                 ┌──────────────────────────────────────────────┐
  modelo.ifc ──▶ │ Capa 1 · Contenedor (Python)                 │
                 │   N01  Nomenclatura del archivo (ISO 19650)  │
                 │   E01  El archivo es un IFC legible          │
                 ├──────────────────────────────────────────────┤
                 │ Capa 2 · Contenido (IDS + ifctester)         │
                 │   R01…Rn  Clases, atributos y propiedades    │
                 └──────────────────────────────────────────────┘
                                      │
                         Consola (PASS/FAIL) + JSON
```

- **Las reglas son datos, no código.** La nomenclatura vive en `lab.toml` y los requisitos de contenido en una matriz TOML que genera el `.ids`. Todo se versiona en Git: cambiar una regla no requiere tocar Python.
- **Cada regla es trazable.** Un FAIL indica a qué necesidad de la entidad responde la regla y cómo corregirlo.
- **Un IDS escrito para IFC4 rechaza un modelo IFC2X3** en lugar de dejarlo pasar en silencio.
- **Un archivo corrupto no detiene la auditoría:** se reporta como incumplimiento.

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

Luego genera los modelos de prueba y audítalos:

```bash
python scripts/generar_ids.py requisitos/LAB01-requisitos.toml
python scripts/make_samples.py
python -m validator samples/
python -m validator samples/ --json reports/auditoria.json
```

## Versión web: teoría, práctica y laboratorio en el navegador

La carpeta `web/` publica **bim-lab** como un sitio estático (Astro + Vue + MDX) organizado alrededor de las **8 actividades de ISO 19650-2 (5.1 a 5.8)**, usando como caso de estudio transversal el expediente técnico ficticio del *Centro de Salud nivel I-4, Tingo María* (`CUI 2550234`, ficticio). El código Python de `validator/` corre **dentro del navegador de cada usuario** con [Pyodide](https://pyodide.org) y la compilación WebAssembly de IfcOpenShell: no hay servidor y los modelos que se suben nunca salen del equipo de quien los audita.

### Módulos disponibles en la web (flujo completo 5.1 a 5.8)

- **Portada (`/`):** mapa de las 8 actividades de ISO 19650-2 (con equivalencias de la Guía Nacional BIM del MEF), módulo aplicado **PMO-BIM · Gobierno de Cartera Invierte.pe** (`/pmo-gorehco/teoria`), ficha del caso de estudio transversal (*Centro de Salud nivel I-4, Tingo María · CUI ficticio 2550234*), etiquetas de rigor (`Normativo` / `Didáctico` / `Propuesta`) y progreso guardado en `localStorage`.
- **Módulo PMO-BIM (`/pmo-gorehco/(teoria|practica|laboratorio)`):** sigue la misma arquitectura pedagógica de 3 pestañas (`1. Teoría` con interruptor Entidad/Proveedor y estructura de las 6 matrices base, `2. Práctica` con 5 ejercicios interactivos sobre el dataset real, y `3. Laboratorio` con el Tablero de Control PMO-BIM nativo sin `iframe` para 12 inversiones Invierte.pe, además de descarga del entregable offline [`web/public/trabajos/Juan_Trujillo_PMO_GOREHCO_2026.html`](web/public/trabajos/Juan_Trujillo_PMO_GOREHCO_2026.html)).
- Cada actividad (`/actividad/5-1` a `/actividad/5-8`) incluye **Teoría** (MDX con interruptor **Entidad / Proveedor** y fuentes oficiales), **Práctica** (ejercicios interactivos con corrección inmediata) y **Laboratorio**:

| Actividad ISO 19650-2 | Laboratorio en el navegador |
|---|---|
| **5.1 Evaluación y necesidad** | Editor de matriz PIR (necesidades como preguntas trazables a hitos y UPSS) con salida TOML |
| **5.2 Invitación a licitar** | Compilador en vivo PIR → EIR → `.ids` 1.0 validado contra XSD usando `validator/ids_builder.py` en Pyodide |
| **5.3 Respuesta a la licitación** | Constructor de Pre-BEP (respuesta punto por punto al EIR), matriz CCA y registro de riesgos |
| **5.4 Nombramiento** | Confirmación de BEP contractual + vistas TIDP/MIDP armadas desde los 29 paquetes de la EDT |
| **5.5 Movilización** | Probador de convención de nombres (`validator/naming.py`) y prueba piloto IFC + IDS en Pyodide |
| **5.6 Producción colaborativa** | Validador IFC/IDS en dos capas (`validator/audit.py` en Pyodide) + simulador de estados del CDE (WIP → Compartido) |
| **5.7 Entrega del modelo** | Compuerta de aceptación de la entidad: pasa a Publicado solo si aprueba el IDS; actas JSON de conformidad u observaciones |
| **5.8 Cierre del proyecto** | Archivo del PIM (Publicado → Archivado) y transferencia AIM, tablero editable de KPIs de calidad y lecciones aprendidas |

```
web/
├── motor.lock.json            versiones fijadas del motor (URL + sha256 de cada rueda)
├── motor/motor_web.py         puente: llama a validator.audit.audit_file, igual que la CLI
├── scripts/preparar-motor.mjs descarga y verifica las ruedas, empaqueta validator/ + lab.toml + ids/ + samples/
├── public/motor/worker.mjs    carga Pyodide en un hilo aparte y ejecuta las auditorías
└── src/
    ├── content/teoria/        fichas teóricas en MDX por actividad (content collections)
    ├── data/                  mapa de las 8 actividades y ejercicios de práctica
    ├── components/            interruptor Entidad/Proveedor, motor de práctica y laboratorios (Vue)
    ├── layouts/               layout base y plantilla de 3 pestañas por actividad
    └── pages/                 portada (`/`) y rutas `/actividad/[id]/(teoria|practica|laboratorio)`
```

Las ruedas y el paquete `lab.zip` se generan al construir; no se versionan en Git.

```bash
cd web
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # sitio estático en web/dist
```

**Despliegue en Vercel:** importar el repositorio, fijar *Root Directory* en `web` (framework Astro, comando `pnpm build`). El build necesita leer `../validator`, `../ids` y `../samples`, que Vercel incluye por defecto.

**Versiones:** la web usa IfcOpenShell e ifctester 0.8.5, la última compilación para el navegador publicada por IfcOpenShell. La CLI puede usar una versión más nueva; ante una diferencia de veredicto, manda la versión fijada en `web/motor.lock.json`.

## Ejemplo de salida

```
────────────────────────────────────────────────────────────────────────
AUDITORÍA: modelo_final_v2.ifc
Esquema IFC: IFC4
────────────────────────────────────────────────────────────────────────
Reglas del contenedor
  [FAIL] N01  Nomenclatura ISO 19650 del archivo
         • Se esperaban 7 campos (proyecto-originador-volumen-nivel-tipo-rol-numero), se encontraron 1 en 'modelo_final_v2'
  [PASS] E01  Archivo IFC legible
Reglas IDS (contenido)
  [PASS] R01  Código de proyecto  (1/1)
  [PASS] R02  Niveles definidos  (1/1)
  [PASS] R03  Nomenclatura de muros  (1/1)
  [FAIL] R04  Propiedades obligatorias de muros  (0/1)
         • IfcWall 'MUR-001' [...]: IsExternal data shall be provided in the dataset Pset_WallCommon → The required property set does not exist
         • IfcWall 'MUR-001' [...]: LoadBearing data shall be provided in the dataset Pset_WallCommon → The required property set does not exist
         ↳ Responde a PIR-04: ¿Qué muros son exteriores y cuáles son portantes?
         ↳ Cómo corregir: Complete IsExternal y LoadBearing en Pset_WallCommon antes de exportar.
────────────────────────────────────────────────────────────────────────
ENTREGABLE RECHAZADO  4/6 reglas cumplidas
```

## De la necesidad a la regla verificable

ISO 19650 encadena los requisitos de información: la entidad parte de sus necesidades como organización (OIR) y como propietaria del activo (AIR), las concreta para el proyecto (PIR) y, en cada contratación, las traduce en requisitos de intercambio (EIR). IDS es la forma verificable por máquina de una parte del EIR.

```
Necesidad de la entidad (PIR)  →  Requisito de intercambio (EIR)  →  Regla verificable (IDS)
"¿Qué muros son portantes?"       Todo muro declara LoadBearing      Pset_WallCommon.LoadBearing
```

La fuente maestra es la matriz `requisitos/LAB01-requisitos.toml`. Cada necesidad se escribe como la pregunta que la entidad necesita responder para decidir; cada requisito declara a qué necesidad responde, su clase (`DIDACTICO`, `NORMATIVO` o `PROPUESTA`) y su fuente. El `.ids` es un **derivado**: no se edita a mano.

```bash
python scripts/generar_ids.py requisitos/LAB01-requisitos.toml          # regenera el .ids
python scripts/generar_ids.py requisitos/LAB01-requisitos.toml --check  # falla si el .ids no está al día
```

Antes de generar, la matriz se valida: ids duplicados, campos faltantes, requisitos que apuntan a una necesidad inexistente y necesidades que ningún requisito responde.

## Uso

```
python -m validator RUTA [RUTA ...] [--ids ARCHIVO.ids] [--config lab.toml] \
    [--json SALIDA.json] [--html INFORME.html] [--excel REPORTE.xlsx] \
    [--comparar PREVIO.json] [--titulo "Título del informe"] [--workers N]
```

| Argumento | Descripción |
|---|---|
| `RUTA` | Uno o más archivos `.ifc`, o carpetas (se auditan todos sus `.ifc`) |
| `--ids` | IDS a aplicar. Por defecto, el definido en `lab.toml` |
| `--config` | Archivo de configuración. Por defecto, `lab.toml` |
| `--json` | Guarda el reporte estructurado en JSON |
| `--html` | Genera un informe técnico HTML autocontenido listo para imprimir o guardar como PDF (A4) |
| `--excel` | Genera un libro Excel (`.xlsx`) con hojas `Resumen`, `Observaciones`, `Detalle_Reglas` y (si aplica) `Comparacion` |
| `--comparar` | Compara el lote actual contra un reporte `--json` previo (observaciones cerradas, persistentes y nuevas) |
| `--titulo` | Título personalizado para la cabecera de los reportes HTML y Excel |
| `--workers` | Procesos en paralelo para carpetas con múltiples `.ifc` (`0` automático según CPU; `1` secuencial) |

**Códigos de salida**, pensados para integración continua o hooks de Git:

| Código | Significado |
|---|---|
| `0` | Todos los entregables aprobados |
| `1` | Al menos un entregable rechazado |
| `2` | Error de uso o de configuración |

## Reglas incluidas

### Nomenclatura del archivo (`lab.toml`)

Estructura basada en los campos de ISO 19650-2, tomando el Anexo Nacional del Reino Unido como referencia:

```
Proyecto-Originador-Volumen-Nivel-Tipo-Rol-Número
  LAB01 -   STZ    -   ZZ  -  01 - M3 - A - 0001 .ifc
```

Cada campo se valida con una expresión regular. Los códigos actuales son de ejemplo: deben ajustarse a lo que defina el estándar de información del proyecto y su Plan de Ejecución BIM (BEP).

### Contenido del modelo (`ids/LAB01-requisitos-minimos.ids`)

> **Reglas didácticas.** R01 a R04 son ejemplos creados para el laboratorio. No provienen de un EIR real ni de una norma. En un proyecto real, cada especificación IDS debe trazarse a la cláusula del requisito de intercambio de información (EIR) que la origina.

| Código | Regla | Técnica IDS |
|---|---|---|
| R01 | El `IfcProject` lleva el código del proyecto (`LAB01`) | Atributo con patrón (`xs:pattern`) |
| R02 | Existe al menos un `IfcBuildingStorey`, y todos tienen nombre | Presencia de clase + atributo obligatorio |
| R03 | Existen muros, y todos se nombran `MUR-###` | Presencia de clase + nomenclatura de elementos |
| R04 | Todo `IfcWall` declara `Pset_WallCommon.IsExternal` y `LoadBearing` | Propiedades obligatorias con tipo de dato |

Cada regla responde a una necesidad (PIR-01 a PIR-04) definida en la matriz.

El archivo es válido contra el esquema XSD oficial de IDS 1.0.

## Estructura del proyecto

```
bim-lab/
├── requisitos/           # Matriz de requisitos: fuente maestra (PIR → EIR → IDS)
├── ids/                  # IDS 1.0 generado desde la matriz (derivado)
├── samples/              # Modelos IFC de prueba (uno válido, uno inválido)
├── scripts/
│   ├── generar_ids.py    # Genera y comprueba el .ids desde la matriz
│   └── make_samples.py   # Genera los modelos de prueba con IfcOpenShell
├── validator/
│   ├── __main__.py       # CLI
│   ├── audit.py          # Orquestador de las dos capas
│   ├── naming.py         # Capa 1: nomenclatura ISO 19650
│   ├── ids_check.py      # Capa 2: ejecución del IDS con ifctester
│   ├── models.py         # CheckResult / AuditReport
│   └── console.py        # Reporte en consola
├── lab.toml              # Configuración de reglas
└── requirements.txt
```

## Contexto: BIM en la inversión pública peruana

La Resolución Directoral N° 0007-2025-EF/63.01 de la DGPMI del MEF aprueba el listado de 14 tipologías de proyectos del Gobierno Nacional y de los gobiernos regionales que se desarrollarán aplicando BIM. Su artículo 3, que establece la obligatoriedad, entra en vigor a los 12 meses de su publicación (agosto de 2026). La obligación alcanza las fases de Formulación y Evaluación y de Ejecución, esta última desde la elaboración del expediente técnico o documento equivalente.

Este laboratorio busca entender esa adopción desde la ingeniería de sistemas: cómo un requisito de información se vuelve verificable, auditable y automatizable.

### Fuentes oficiales

Fecha de consulta: 2026-11-05.

| Fuente | Emisor | Uso en este repositorio |
|---|---|---|
| [RD N° 0007-2025-EF/63.01 (nota oficial)](https://mef.gob.pe/planbimperu/novedadesbim/novedad-20250813.html) | MEF · Plan BIM Perú | Tipologías y obligatoriedad de BIM |
| [Plazos de adopción para Gobierno Nacional y GORE](https://mef.gob.pe/planbimperu/novedadesbim/novedad-20250902-2.html) | MEF · Plan BIM Perú | Fases y plazos de aplicación |
| [Recursos BIM: Guía Nacional BIM y plantillas](https://mef.gob.pe/planbimperu/recursosbim.html) | MEF · Plan BIM Perú | Marco de gestión de información y plantillas EIR, BEP, MIDP y TIDP |
| ISO 19650-1 e ISO 19650-2 | ISO · INACAL | Procesos de entrega y estados del CDE. Norma de pago: se cita, no se reproduce |

Este repositorio no reproduce el texto de las normas. Ante cualquier discrepancia, prevalece la fuente oficial.

## Limitaciones conocidas

- **IDS no valida el nombre del archivo.** Por eso la nomenclatura se resuelve en Python, en la capa 1.
- **ifctester 0.9 no lee el atributo `identifier`** de las especificaciones IDS. El código de cada regla se toma del inicio de su nombre (`"R04 - ..."`).
- **Los modelos de prueba son mínimos.** Los modelos exportados desde software de autoría (Revit, Archicad) suelen presentar incumplimientos que no aparecen aquí.

## Hoja de ruta

- [x] **Etapa 1:** validación de entregables (nomenclatura + IDS)
- [x] **Etapa 2:** cadena de requisitos trazable (PIR → EIR → IDS) con matriz como fuente maestra
- [ ] **Etapa 2b:** matriz alimentada desde las plantillas oficiales del MEF (EIR, MIDP)
- [ ] **Etapa 3:** auditar modelos reales exportados desde software de autoría
- [ ] **Etapa 4:** versionado y líneas base de la información con Git (tags y releases) y su relación con un CDE institucional
- [ ] **Etapa 5:** microservicio (API + Docker) e integración continua

## Versionado y CDE

Este repositorio **no se declara como Entorno de Datos Común (CDE)**. El CDE es el sistema institucional donde la información cambia de estado (en progreso, compartido, publicado, archivado). Git cumple otro papel: conserva el historial y fija líneas base.

- El trabajo vigente vive en rutas y nombres estables. No se crean carpetas por estado ni archivos `final`, `final2` o con fecha.
- Las versiones siguen versionado semántico: `0.x` para borradores y `1.0.0` para la primera línea base aprobada.
- Cada línea base se marca con un tag anotado (por ejemplo, `v0.1.0`) y una release.

## Tecnologías

- [IfcOpenShell](https://ifcopenshell.org/): lectura y generación de modelos IFC
- [IfcTester](https://pypi.org/project/ifctester/): ejecución de especificaciones IDS
- [IDS 1.0](https://github.com/buildingSMART/IDS) de buildingSMART International

## Autor

**Juan Sebastian Trujillo Zevallos**, Ingeniero de Sistemas · [sebastz.com](https://sebastz.com) · [GitHub](https://github.com/SebasTZ)
