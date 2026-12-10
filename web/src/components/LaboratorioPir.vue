<script setup>
import { computed, onMounted, ref, watch } from "vue";

const CLAVE_LS = "bim-lab:pir:5-1:v1";

const HITOS = [
  "H-02 · Estudios básicos",
  "H-03 · Anteproyecto arquitectónico",
  "H-04 · Ingeniería de detalle",
  "H-05 · Coordinación federada",
  "H-06 · Metrados y presupuesto",
  "H-08 · Aprobación y cierre",
];

const UPSS_LISTA = [
  "General / Todo el establecimiento",
  "UPSS Consulta Externa",
  "UPSS Urgencias y Emergencias",
  "UPSS Internamiento",
  "UPSS Centro Obstétrico",
  "UPSS Ayuda al Diagnóstico",
  "UPSS Farmacia",
  "Servicios Generales y Salud Ambiental",
];

const PLANTILLA_CSTM = {
  proyecto: "CSTM",
  titulo: "CS I-4 Tingo María - Matriz de necesidades de información (PIR)",
  cui: "2550234 (ficticio)",
  clase: "PROPUESTA",
  necesidades: [
    {
      id: "PIR-01",
      pregunta: "¿La entrega pertenece al expediente técnico del Centro de Salud I-4 Tingo María?",
      decision: "Registrar el contenedor en el expediente correcto dentro del EDC y habilitar revisión.",
      hito: "H-03 · Anteproyecto arquitectónico",
      upss: "General / Todo el establecimiento",
      clase: "PROPUESTA",
      fuente: "Estándar de información del proyecto (caso ficticio CSTM)",
    },
    {
      id: "PIR-02",
      pregunta: "¿Cada ambiente asistencial declara su código, nombre de UPSS y área útil conforme al programa médico arquitectónico?",
      decision: "Validar la cobertura de la cartera de servicios y el cumplimiento de áreas mínimas antes de ingeniería de detalle.",
      hito: "H-03 · Anteproyecto arquitectónico",
      upss: "UPSS Consulta Externa",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a cláusula específica de NTS N° 113-MINSA/DGIEM-V.01 y RNE A.050",
    },
    {
      id: "PIR-03",
      pregunta: "¿Qué niveles y elevaciones conforman el bloque asistencial y el bloque de servicios?",
      decision: "Compatibilizar alturas libres entre arquitectura, estructuras e instalaciones y metrar por piso.",
      hito: "H-04 · Ingeniería de detalle",
      upss: "General / Todo el establecimiento",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a NTS N° 113-MINSA/DGIEM-V.01 (alturas libres mínimas)",
    },
    {
      id: "PIR-04",
      pregunta: "¿Qué ambientes de urgencias, internamiento y partos requieren puntos de gases medicinales y climatización?",
      decision: "Coordinar recorridos críticos sin interferencias con la estructura antes del presupuesto.",
      hito: "H-05 · Coordinación federada",
      upss: "UPSS Urgencias y Emergencias",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a NTS N° 113-MINSA/DGIEM-V.01 (instalaciones mecánicas)",
    },
    {
      id: "PIR-05",
      pregunta: "¿Qué equipamiento biomédico y mobiliario corresponde a cada ambiente y qué acometida técnica requiere?",
      decision: "Vincular el listado de equipamiento con las partidas presupuestales y preparar datos para operación (AIR).",
      hito: "H-06 · Metrados y presupuesto",
      upss: "UPSS Internamiento",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a anexos de equipamiento I-4 de NTS N° 113-MINSA/DGIEM-V.01",
    },
  ],
};

const PLANTILLA_LAB01 = {
  proyecto: "LAB01",
  titulo: "LAB01 - Requisitos mínimos de entrega (arquitectura)",
  cui: "No aplica (ejemplo base)",
  clase: "DIDACTICO",
  necesidades: [
    {
      id: "PIR-01",
      pregunta: "¿La entrega pertenece a este proyecto?",
      decision: "Registrar la entrega en el expediente correcto",
      hito: "H-03 · Anteproyecto arquitectónico",
      upss: "General / Todo el establecimiento",
      clase: "DIDACTICO",
      fuente: "requisitos/LAB01-requisitos.toml",
    },
    {
      id: "PIR-02",
      pregunta: "¿En qué nivel del edificio está cada elemento?",
      decision: "Coordinar especialidades y metrar por piso",
      hito: "H-04 · Ingeniería de detalle",
      upss: "General / Todo el establecimiento",
      clase: "DIDACTICO",
      fuente: "requisitos/LAB01-requisitos.toml",
    },
    {
      id: "PIR-03",
      pregunta: "¿Se puede identificar cada muro en planos y metrados?",
      decision: "Vincular el modelo con el presupuesto y las observaciones",
      hito: "H-06 · Metrados y presupuesto",
      upss: "General / Todo el establecimiento",
      clase: "DIDACTICO",
      fuente: "requisitos/LAB01-requisitos.toml",
    },
    {
      id: "PIR-04",
      pregunta: "¿Qué muros son exteriores y cuáles son portantes?",
      decision: "Revisar la envolvente y la estructura",
      hito: "H-05 · Coordinación federada",
      upss: "General / Todo el establecimiento",
      clase: "DIDACTICO",
      fuente: "requisitos/LAB01-requisitos.toml",
    },
    {
      id: "PIR-05",
      pregunta: "¿A qué altura está cada nivel?",
      decision: "Compatibilizar arquitectura con estructuras",
      hito: "H-04 · Ingeniería de detalle",
      upss: "General / Todo el establecimiento",
      clase: "DIDACTICO",
      fuente: "requisitos/LAB01-requisitos.toml",
    },
  ],
};

const clonar = (x) => JSON.parse(JSON.stringify(x));

const casoActivo = ref("CSTM");
const proyecto = ref(PLANTILLA_CSTM.proyecto);
const titulo = ref(PLANTILLA_CSTM.titulo);
const cui = ref(PLANTILLA_CSTM.cui);
const claseGeneral = ref(PLANTILLA_CSTM.clase);
const necesidades = ref(clonar(PLANTILLA_CSTM.necesidades));
const avisoCopia = ref("");

function cargarPlantilla(nombre) {
  const base = nombre === "LAB01" ? PLANTILLA_LAB01 : PLANTILLA_CSTM;
  casoActivo.value = nombre;
  proyecto.value = base.proyecto;
  titulo.value = base.titulo;
  cui.value = base.cui;
  claseGeneral.value = base.clase;
  necesidades.value = clonar(base.necesidades);
  avisoCopia.value = "";
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(CLAVE_LS);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && Array.isArray(saved.necesidades) && saved.necesidades.length) {
      casoActivo.value = saved.casoActivo || "CSTM";
      proyecto.value = saved.proyecto || PLANTILLA_CSTM.proyecto;
      titulo.value = saved.titulo || PLANTILLA_CSTM.titulo;
      cui.value = saved.cui || PLANTILLA_CSTM.cui;
      claseGeneral.value = saved.claseGeneral || "PROPUESTA";
      necesidades.value = saved.necesidades;
    }
  } catch {
    // localStorage no disponible
  }
});

watch(
  [casoActivo, proyecto, titulo, cui, claseGeneral, necesidades],
  () => {
    try {
      localStorage.setItem(
        CLAVE_LS,
        JSON.stringify({
          casoActivo: casoActivo.value,
          proyecto: proyecto.value,
          titulo: titulo.value,
          cui: cui.value,
          claseGeneral: claseGeneral.value,
          necesidades: necesidades.value,
          actualizado: new Date().toISOString(),
        }),
      );
    } catch {
      // ignorar si el navegador bloquea storage
    }
  },
  { deep: true },
);

function siguienteCodigo() {
  let max = 0;
  for (const n of necesidades.value) {
    const m = /^PIR-(\d+)$/.exec((n.id || "").trim());
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `PIR-${String(max + 1).padStart(2, "0")}`;
}

function agregarPir() {
  necesidades.value.push({
    id: siguienteCodigo(),
    pregunta: "¿Qué información necesita verificar la entidad en este hito?",
    decision: "",
    hito: HITOS[1],
    upss: UPSS_LISTA[0],
    clase: casoActivo.value === "LAB01" ? "DIDACTICO" : "PROPUESTA",
    fuente: casoActivo.value === "LAB01" ? "Ejemplo del laboratorio" : "Pendiente de amarre a norma técnica vigente",
  });
}

function eliminarPir(idx) {
  if (necesidades.value.length <= 1) return;
  necesidades.value.splice(idx, 1);
}

function moverPir(idx, delta) {
  const dest = idx + delta;
  if (dest < 0 || dest >= necesidades.value.length) return;
  const copia = [...necesidades.value];
  [copia[idx], copia[dest]] = [copia[dest], copia[idx]];
  necesidades.value = copia;
}

const REGEX_SOFTWARE = /\b(revit|archicad|navisworks|autocad|civil\s*3d|tekla|lod\s*[1-5]00)\b/i;

const diagnostico = computed(() => {
  const errores = [];
  const avisos = [];
  const vistos = new Set();

  if (!proyecto.value.trim()) errores.push("El código de proyecto no puede estar vacío.");

  necesidades.value.forEach((n, idx) => {
    const num = idx + 1;
    const id = (n.id || "").trim();
    const preg = (n.pregunta || "").trim();
    const dec = (n.decision || "").trim();

    if (!id) errores.push(`Fila ${num}: falta el identificador (ej. PIR-0${num}).`);
    else {
      if (vistos.has(id)) errores.push(`${id}: identificador duplicado (generar_ids.py lo rechazará).`);
      vistos.add(id);
      if (!/^PIR-\d{2,}$/.test(id)) {
        avisos.push(`${id}: conviene usar el formato estándar PIR-## (ej. PIR-01).`);
      }
    }

    if (!preg) {
      errores.push(`${id || `Fila ${num}`}: falta la pregunta de necesidad de información.`);
    } else {
      if (!preg.includes("?")) {
        avisos.push(`${id || `Fila ${num}`}: redacta la necesidad como pregunta (¿...?) para clarificar qué debe responder el modelo.`);
      }
      if (REGEX_SOFTWARE.test(preg)) {
        avisos.push(
          `${id || `Fila ${num}`}: evita mencionar software propietario o niveles LOD genéricos en una PIR; enfócate en la información y la decisión.`,
        );
      }
    }

    if (!dec) {
      errores.push(`${id || `Fila ${num}`}: falta indicar la decisión que tomará la entidad con esta respuesta.`);
    }
  });

  return { errores, avisos, valido: errores.length === 0 };
});

function escToml(texto) {
  return String(texto ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ")
    .trim();
}

const tomlGenerado = computed(() => {
  const codigo = (proyecto.value || "CSTM").trim().toUpperCase();
  const hoy = new Date().toISOString().slice(0, 10);
  const lineas = [
    `# Matriz de necesidades de información (PIR) · ${codigo}`,
    `# Generada en bim-lab (Actividad 5.1 Evaluación y necesidad).`,
    `# CUI: ${cui.value || "ficticio"} · Clase general: ${claseGeneral.value}`,
    `# Nota: en la Actividad 5.2 cada [[necesidad]] se vincula con [[requisito]] (EIR) para compilar el .ids.`,
    ``,
    `[meta]`,
    `proyecto    = "${escToml(codigo)}"`,
    `titulo      = "${escToml(titulo.value)}"`,
    `version     = "0.1.0"`,
    `fecha       = "${hoy}"`,
    `ifc_version = ["IFC2X3", "IFC4"]`,
    `clase       = "${escToml(claseGeneral.value)}"`,
    `salida      = "ids/${escToml(codigo)}-requisitos-minimos.ids"`,
    ``,
    `# 1. Necesidades de información de la entidad (PIR)`,
  ];

  for (const n of necesidades.value) {
    lineas.push(``);
    lineas.push(`[[necesidad]]`);
    lineas.push(`id       = "${escToml(n.id)}"`);
    lineas.push(`pregunta = "${escToml(n.pregunta)}"`);
    lineas.push(`decision = "${escToml(n.decision)}"`);
    if (n.hito) lineas.push(`hito     = "${escToml(n.hito)}"`);
    if (n.upss) lineas.push(`upss     = "${escToml(n.upss)}"`);
    if (n.clase) lineas.push(`clase    = "${escToml(n.clase)}"`);
    if (n.fuente) lineas.push(`fuente   = "${escToml(n.fuente)}"`);
  }

  return lineas.join("\n") + "\n";
});

async function copiarToml() {
  try {
    await navigator.clipboard.writeText(tomlGenerado.value);
    avisoCopia.value = "TOML copiado al portapapeles.";
  } catch {
    avisoCopia.value = "No se pudo copiar automáticamente; selecciona el bloque TOML y cópialo manualmente.";
  }
}

function descargarToml() {
  const codigo = (proyecto.value || "CSTM").trim().replace(/[^A-Za-z0-9_-]/g, "") || "CSTM";
  const blob = new Blob([tomlGenerado.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: `${codigo}-pir.toml` });
  a.click();
  URL.revokeObjectURL(url);
  avisoCopia.value = `Archivo ${codigo}-pir.toml descargado.`;
}
</script>

<template>
  <section class="lab-pir" aria-label="Editor interactivo de matriz PIR">
    <!-- Cabecera y selector de plantilla -->
    <div class="panel barra-superior">
      <div>
        <h2>Editor de matriz PIR (Requisitos de Información del Proyecto)</h2>
        <p class="nota">
          Redacta cada necesidad de información como una <strong>pregunta accionable</strong> ligada a una <strong>decisión</strong> y a un <strong>hito</strong>.
          El bloque TOML resultante sigue el mismo esquema que <code>requisitos/LAB01-requisitos.toml</code> y servirá de entrada directa en la Actividad 5.2 (PIR → EIR → IDS).
        </p>
      </div>
      <div class="plantillas">
        <button
          type="button"
          class="boton chico"
          :class="{ primario: casoActivo === 'CSTM' }"
          @click="cargarPlantilla('CSTM')"
        >
          Cargar caso CS I-4 Tingo María
        </button>
        <button
          type="button"
          class="boton chico"
          :class="{ primario: casoActivo === 'LAB01' }"
          @click="cargarPlantilla('LAB01')"
        >
          Ver plantilla base LAB01
        </button>
      </div>
    </div>

    <!-- Metadatos del proyecto -->
    <div class="panel meta-panel">
      <h3>1. Encabezado de la matriz (<code>[meta]</code>)</h3>
      <div class="meta-campos">
        <label>
          <span>Código de proyecto</span>
          <input v-model="proyecto" type="text" maxlength="12" class="mono" />
        </label>
        <label class="ancho">
          <span>Título de la matriz</span>
          <input v-model="titulo" type="text" />
        </label>
        <label>
          <span>CUI (declarado ficticio)</span>
          <input v-model="cui" type="text" class="mono" />
        </label>
        <label class="ancho">
          <span>Clase general</span>
          <select v-model="claseGeneral">
            <option value="PROPUESTA">PROPUESTA (pendiente de amarre normativo)</option>
            <option value="DIDACTICO">DIDACTICO (ejemplo del laboratorio)</option>
            <option value="NORMATIVO">NORMATIVO (amarrado a norma vigente)</option>
          </select>
        </label>
      </div>
    </div>

    <!-- Lista editable de PIR -->
    <div class="panel editor-lista">
      <div class="lista-cab">
        <div>
          <h3>2. Necesidades de información (<code>[[necesidad]]</code> · {{ necesidades.length }})</h3>
          <p class="nota">Cada fila representa una pregunta que la entidad necesita responder para aprobar un hito.</p>
        </div>
        <button type="button" class="boton primario chico" @click="agregarPir">+ Agregar necesidad PIR</button>
      </div>

      <ol class="pir-items">
        <li v-for="(n, idx) in necesidades" :key="idx" class="pir-card">
          <div class="pir-card-top">
            <label class="id-campo">
              <span class="sr-only">Identificador PIR</span>
              <input v-model="n.id" type="text" class="mono" placeholder="PIR-01" />
            </label>
            <span
              class="insignia"
              :class="{
                'clase-propuesta': n.clase === 'PROPUESTA',
                'clase-didactico': n.clase === 'DIDACTICO',
                'clase-normativo': n.clase === 'NORMATIVO',
              }"
            >
              {{ n.clase }}
            </span>
            <div class="pir-controles">
              <button type="button" class="boton chico" :disabled="idx === 0" aria-label="Subir PIR" @click="moverPir(idx, -1)">↑</button>
              <button
                type="button"
                class="boton chico"
                :disabled="idx === necesidades.length - 1"
                aria-label="Bajar PIR"
                @click="moverPir(idx, 1)"
              >
                ↓
              </button>
              <button
                type="button"
                class="boton chico peligro"
                :disabled="necesidades.length <= 1"
                :aria-label="`Eliminar ${n.id || 'fila'}`"
                @click="eliminarPir(idx)"
              >
                Eliminar
              </button>
            </div>
          </div>

          <div class="pir-grid">
            <label class="span-2">
              <span>Pregunta de la entidad (qué necesita saber)</span>
              <textarea v-model="n.pregunta" rows="2" placeholder="¿Qué necesita verificar la entidad?"></textarea>
            </label>
            <label class="span-2">
              <span>Decisión asociada (para qué le sirve la respuesta)</span>
              <input v-model="n.decision" type="text" placeholder="Ej. Aprobar el anteproyecto antes de ingeniería de detalle" />
            </label>
            <label>
              <span>Hito de entrega</span>
              <select v-model="n.hito">
                <option v-for="h in HITOS" :key="h" :value="h">{{ h }}</option>
              </select>
            </label>
            <label>
              <span>UPSS / Ámbito</span>
              <select v-model="n.upss">
                <option v-for="u in UPSS_LISTA" :key="u" :value="u">{{ u }}</option>
              </select>
            </label>
            <label>
              <span>Clasificación</span>
              <select v-model="n.clase">
                <option value="PROPUESTA">PROPUESTA</option>
                <option value="DIDACTICO">DIDACTICO</option>
                <option value="NORMATIVO">NORMATIVO</option>
              </select>
            </label>
            <label>
              <span>Fuente o referencia</span>
              <input v-model="n.fuente" type="text" placeholder="Ej. NTS N° 113-MINSA/DGIEM-V.01" />
            </label>
          </div>
        </li>
      </ol>
    </div>

    <!-- Validación en vivo + salida TOML -->
    <div class="salida-grid">
      <section class="panel validacion" aria-live="polite">
        <h3>3. Revisión de coherencia</h3>
        <p class="estado-val" :class="diagnostico.valido ? 'val-ok' : 'val-mal'">
          <strong>
            {{ diagnostico.valido ? "[VÁLIDA] Estructura lista para pasar a 5.2 (EIR → IDS)" : "[CON ERRORES] Corrige los campos obligatorios" }}
          </strong>
        </p>

        <div v-if="diagnostico.errores.length" class="bloque-msg msg-err">
          <h4>Errores estructurales ({{ diagnostico.errores.length }})</h4>
          <ul>
            <li v-for="(e, i) in diagnostico.errores" :key="i">{{ e }}</li>
          </ul>
        </div>

        <div v-if="diagnostico.avisos.length" class="bloque-msg msg-aviso">
          <h4>Recomendaciones metodológicas ({{ diagnostico.avisos.length }})</h4>
          <ul>
            <li v-for="(a, i) in diagnostico.avisos" :key="i">{{ a }}</li>
          </ul>
        </div>

        <p v-if="diagnostico.valido && !diagnostico.avisos.length" class="nota">
          Todas las necesidades tienen identificador único, están redactadas como pregunta sin atarse a software propietario y declaran la decisión asociada.
        </p>
      </section>

      <section class="panel salida-toml">
        <div class="toml-cab">
          <h3>4. Salida en formato TOML</h3>
          <div class="toml-botones">
            <button type="button" class="boton chico" @click="copiarToml">Copiar TOML</button>
            <button type="button" class="boton primario chico" :disabled="!diagnostico.valido" @click="descargarToml">
              Descargar .toml
            </button>
          </div>
        </div>
        <p v-if="avisoCopia" class="aviso-copia" role="status" aria-live="polite">{{ avisoCopia }}</p>
        <pre class="codigo-toml"><code>{{ tomlGenerado }}</code></pre>
      </section>
    </div>
  </section>
</template>

<style scoped>
.lab-pir { display: grid; gap: 1.25rem; }
.barra-superior {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.7rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.plantillas { display: flex; flex-wrap: wrap; gap: 0.5rem; }

.meta-campos {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}
.meta-campos .ancho { grid-column: span 2; }
label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; color: var(--tinta-2); }
input, textarea, select {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.42rem 0.55rem;
  width: 100%;
}
textarea { resize: vertical; line-height: 1.45; }

.lista-cab {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.lista-cab h3 { margin: 0 0 0.15rem; }

.pir-items { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; }
.pir-card {
  border: 1px solid var(--linea);
  border-radius: 5px;
  padding: 0.9rem 1rem;
  background: var(--papel-claro);
}
.pir-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
  padding-bottom: 0.55rem;
  border-bottom: 1px dashed var(--linea);
}
.id-campo { width: 7.5rem; }
.id-campo input { font-weight: 700; color: var(--azul); padding: 0.28rem 0.45rem; }
.pir-controles { margin-left: auto; display: flex; gap: 0.35rem; flex-wrap: wrap; }
.peligro { border-color: var(--mal); color: var(--mal); }
.peligro:hover:not(:disabled) { background: var(--mal-fondo); }

.pir-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}
.span-2 { grid-column: 1 / -1; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.salida-grid {
  display: grid;
  grid-template-columns: 1fr 1.35fr;
  gap: 1.25rem;
  align-items: start;
}
.estado-val {
  margin: 0 0 0.85rem;
  padding: 0.55rem 0.75rem;
  border-radius: 4px;
  font-size: 0.9rem;
}
.val-ok { background: var(--ok-fondo); color: var(--ok); }
.val-mal { background: var(--mal-fondo); color: var(--mal); }

.bloque-msg { margin-top: 0.75rem; padding: 0.65rem 0.8rem; border-radius: 4px; font-size: 0.88rem; }
.bloque-msg h4 { margin: 0 0 0.35rem; font-size: 0.86rem; }
.bloque-msg ul { margin: 0; padding-left: 1.15rem; }
.bloque-msg li { margin: 0.25rem 0; }
.msg-err { background: var(--mal-fondo); color: var(--tinta); border: 1px solid #dfafa5; }
.msg-err h4 { color: var(--mal); }
.msg-aviso { background: var(--aviso-fondo); color: var(--tinta); border: 1px solid #dcc38c; }
.msg-aviso h4 { color: var(--aviso); }

.toml-cab {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-bottom: 0.6rem;
}
.toml-cab h3 { margin: 0; }
.toml-botones { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.aviso-copia { margin: 0 0 0.6rem; font-size: 0.84rem; font-weight: 600; color: var(--ok); }
.codigo-toml {
  margin: 0;
  padding: 0.9rem;
  background: var(--papel-2);
  border: 1px solid var(--linea);
  border-radius: 4px;
  overflow-x: auto;
  max-height: 28rem;
  font-size: 0.8rem;
  line-height: 1.45;
}

@media (max-width: 820px) {
  .meta-campos { grid-template-columns: 1fr 1fr; }
  .meta-campos .ancho { grid-column: 1 / -1; }
  .salida-grid { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .meta-campos, .pir-grid { grid-template-columns: 1fr; }
  .pir-controles { margin-left: 0; }
}
</style>
