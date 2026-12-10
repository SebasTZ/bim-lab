<script setup>
import { computed, onBeforeUnmount, ref } from "vue";

const PASOS = [
  { id: "python", texto: "Python en el navegador" },
  { id: "paquetes", texto: "Librerías científicas" },
  { id: "ifcopenshell", texto: "IfcOpenShell e ifctester" },
  { id: "laboratorio", texto: "Reglas del laboratorio" },
];

const estado = ref("apagado"); // apagado | cargando | listo | error
const pasoActual = ref(null);
const info = ref(null);
const error = ref("");
const segundos = ref(0);

const idsElegido = ref("");
const idsPropio = ref(null);
const cola = ref([]);
const arrastrando = ref(false);
const auditando = ref(false);
const resultado = ref(null);
const abiertos = ref(new Set());

let worker = null;
let pendientes = new Map();
let siguienteId = 1;
let reloj = null;

function encender() {
  estado.value = "cargando";
  error.value = "";
  segundos.value = 0;
  const inicio = performance.now();
  reloj = setInterval(() => (segundos.value = Math.round((performance.now() - inicio) / 1000)), 500);
  worker = new Worker("/motor/worker.mjs", { type: "module" });
  worker.onmessage = ({ data }) => {
    if (data.tipo === "progreso") pasoActual.value = data.paso;
    else if (data.tipo === "listo") {
      clearInterval(reloj);
      info.value = data.info;
      idsElegido.value = data.info.ids_default;
      estado.value = "listo";
    } else if (data.tipo === "resultado" || data.tipo === "error") {
      const p = pendientes.get(data.id);
      if (p) {
        pendientes.delete(data.id);
        data.tipo === "error" ? p.reject(new Error(data.mensaje)) : p.resolve(data.resultado);
      } else if (data.tipo === "error") {
        clearInterval(reloj);
        estado.value = "error";
        error.value = data.mensaje;
      }
    }
  };
  worker.onerror = (e) => {
    clearInterval(reloj);
    estado.value = "error";
    error.value = e.message || "El motor no pudo iniciar.";
  };
  worker.postMessage({ tipo: "iniciar" });
}

onBeforeUnmount(() => {
  clearInterval(reloj);
  worker?.terminate();
});

function pedir(mensaje, transferir = []) {
  const id = siguienteId++;
  return new Promise((resolve, reject) => {
    pendientes.set(id, { resolve, reject });
    worker.postMessage({ ...mensaje, id }, transferir);
  });
}

const estadoPaso = (id) => {
  const i = PASOS.findIndex((p) => p.id === id);
  const actual = PASOS.findIndex((p) => p.id === pasoActual.value);
  if (estado.value === "listo" || i < actual) return "hecho";
  return i === actual ? "activo" : "espera";
};

const patronNombre = computed(() => {
  if (!info.value) return "";
  const n = info.value.naming;
  return n.fields.join(n.separator);
});

function agregar(lista) {
  for (const f of lista) {
    if (!f.name.toLowerCase().endsWith(".ifc")) continue;
    if (!cola.value.some((c) => c.name === f.name && c.size === f.size)) cola.value.push(f);
  }
}
const alSoltar = (e) => {
  arrastrando.value = false;
  agregar(e.dataTransfer.files);
};
const quitar = (i) => cola.value.splice(i, 1);
const tamano = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

function elegirIds(e) {
  const f = e.target.files[0];
  if (f) {
    idsPropio.value = f;
    idsElegido.value = "__propio__";
  }
}

async function auditar(conMuestras = false) {
  auditando.value = true;
  error.value = "";
  try {
    const archivos = conMuestras ? [] : await Promise.all(cola.value.map(async (f) => ({ nombre: f.name, datos: await f.arrayBuffer() })));
    let ids = { repo: idsElegido.value };
    if (idsElegido.value === "__propio__" && idsPropio.value) ids = { nombre: idsPropio.value.name, datos: await idsPropio.value.arrayBuffer() };
    const transferir = [...archivos.map((a) => a.datos), ...(ids.datos ? [ids.datos] : [])];
    const inicio = performance.now();
    const r = await pedir({ tipo: "auditar", archivos, muestras: conMuestras ? [...info.value.muestras] : [], ids }, transferir);
    r.duracion = ((performance.now() - inicio) / 1000).toFixed(1);
    resultado.value = r;
    abiertos.value = new Set(r.reports.flatMap((rep) => rep.checks.filter((c) => !c.passed).map((c) => `${rep.file}:${c.code}`)));
    try {
      localStorage.setItem("bim-lab:auditoria:5-6:v1", JSON.stringify(r));
      window.dispatchEvent(new CustomEvent("bim-lab:auditoria-5-6", { detail: r }));
    } catch {
      // localStorage no disponible
    }
  } catch (e) {
    error.value = e.message;
  } finally {
    auditando.value = false;
  }
}

const aprobados = computed(() => resultado.value?.reports.filter((r) => r.verdict === "PASS").length ?? 0);
const cumplidas = (rep) => rep.checks.filter((c) => c.passed).length;
const grupos = (rep) => [
  { titulo: "Contenedor · nombre y lectura del archivo", checks: rep.checks.filter((c) => c.source === "contenedor") },
  { titulo: "Contenido · reglas del IDS", checks: rep.checks.filter((c) => c.source === "ids") },
].filter((g) => g.checks.length);
const clave = (rep, c) => `${rep.file}:${c.code}`;
function alternar(k) {
  const s = new Set(abiertos.value);
  s.has(k) ? s.delete(k) : s.add(k);
  abiertos.value = s;
}

function descargarJson() {
  const { duracion, ...datos } = resultado.value;
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `auditoria-${datos.generated_at.replace(/[:T]/g, "-")}.json` });
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <section class="lab">
    <!-- Motor -->
    <div v-if="estado !== 'listo'" class="panel motor">
      <div class="motor-texto">
        <h2>Motor de validación</h2>
        <p>
          El validador es código Python (IfcOpenShell + ifctester) y corre <strong>dentro de tu navegador</strong>.
          Tus modelos no se suben a ningún servidor.
        </p>
        <p class="nota">La primera vez descarga unos 30 MB; después queda en la caché de tu navegador.</p>
        <button v-if="estado === 'apagado' || estado === 'error'" class="boton primario" @click="encender">
          {{ estado === "error" ? "Reintentar" : "Encender el laboratorio" }}
        </button>
        <p v-if="estado === 'error'" class="error">No se pudo iniciar: {{ error }}</p>
      </div>
      <ol v-if="estado === 'cargando'" class="pasos" aria-live="polite">
        <li v-for="p in PASOS" :key="p.id" :class="estadoPaso(p.id)">
          <span class="marca-paso" aria-hidden="true"></span>{{ p.texto }}
        </li>
        <li class="tiempo">{{ segundos }} s</li>
      </ol>
    </div>

    <template v-else>
      <!-- Configuración visible: las reglas son datos del repositorio -->
      <div class="panel config">
        <div>
          <h3>Convención de nombre <small>lab.toml</small></h3>
          <p class="mono patron">{{ patronNombre }}</p>
          <p class="nota">Ejemplo válido: <code>LAB01-STZ-ZZ-01-M3-A-0001.ifc</code></p>
        </div>
        <div>
          <h3>Requisitos de contenido <small>IDS</small></h3>
          <select v-model="idsElegido" aria-label="IDS a aplicar">
            <option v-for="i in info.ids" :key="i" :value="i">{{ i.replace("ids/", "") }}</option>
            <option v-if="idsPropio" value="__propio__">{{ idsPropio.name }} (tuyo)</option>
          </select>
          <label class="enlace">
            <input type="file" accept=".ids,.xml" @change="elegirIds" hidden />
            Usar mi propio .ids
          </label>
        </div>
        <div class="versiones mono">IfcOpenShell {{ info.ifcopenshell }} · ifctester {{ info.ifctester }}</div>
      </div>

      <!-- Entrada -->
      <div
        class="soltar"
        :class="{ activo: arrastrando }"
        @dragover.prevent="arrastrando = true"
        @dragleave="arrastrando = false"
        @drop.prevent="alSoltar"
      >
        <p><strong>Arrastra aquí tus archivos .ifc</strong> o</p>
        <label class="boton">
          <input type="file" accept=".ifc" multiple hidden @change="agregar($event.target.files); $event.target.value = ''" />
          Elegir archivos
        </label>
        <ul v-if="cola.length" class="cola">
          <li v-for="(f, i) in cola" :key="f.name + f.size">
            <span class="mono">{{ f.name }}</span><span class="peso">{{ tamano(f.size) }}</span>
            <button class="quitar" :aria-label="`Quitar ${f.name}`" @click="quitar(i)">×</button>
          </li>
        </ul>
      </div>
      <div class="acciones">
        <button class="boton primario" :disabled="!cola.length || auditando" @click="auditar(false)">
          {{ auditando ? "Auditando…" : `Auditar ${cola.length || ""} archivo${cola.length === 1 ? "" : "s"}` }}
        </button>
        <button class="boton" :disabled="auditando" @click="auditar(true)">Probar con los modelos de ejemplo</button>
      </div>
      <p v-if="error" class="error">{{ error }}</p>

      <!-- Resultados -->
      <section v-if="resultado" class="resultados" aria-live="polite">
        <header class="resumen">
          <p>
            <strong>{{ aprobados }}/{{ resultado.reports.length }}</strong> entregable(s) aprobado(s) con
            <code>{{ resultado.ids }}</code> · {{ resultado.duracion }} s
          </p>
          <button class="boton chico" @click="descargarJson">Descargar reporte JSON</button>
        </header>

        <article v-for="rep in resultado.reports" :key="rep.file" class="reporte" :class="rep.verdict === 'PASS' ? 'ok' : 'mal'">
          <header>
            <div>
              <h3 class="mono">{{ rep.file }}</h3>
              <p class="nota">Esquema {{ rep.schema || "desconocido" }}</p>
            </div>
            <div class="veredicto">
              <span>{{ rep.verdict === "PASS" ? "Aprobado" : "Rechazado" }}</span>
              <small>{{ cumplidas(rep) }}/{{ rep.checks.length }} reglas</small>
            </div>
          </header>

          <div v-for="g in grupos(rep)" :key="g.titulo" class="grupo">
            <h4>{{ g.titulo }}</h4>
            <ul>
              <li v-for="c in g.checks" :key="c.code" :class="c.passed ? 'pasa' : 'falla'">
                <button class="regla" :aria-expanded="abiertos.has(clave(rep, c))" :disabled="c.passed && !c.details.length" @click="alternar(clave(rep, c))">
                  <span class="estado">{{ c.passed ? "PASA" : "FALLA" }}</span>
                  <span class="mono codigo">{{ c.code }}</span>
                  <span class="nombre">{{ c.name }}</span>
                  <span v-if="c.source === 'ids'" class="conteo mono">{{ c.applicable - c.failed }}/{{ c.applicable }}</span>
                </button>
                <div v-if="abiertos.has(clave(rep, c))" class="detalle">
                  <ul v-if="c.details.length" class="incidencias">
                    <li v-for="(d, i) in c.details" :key="i">{{ d }}</li>
                  </ul>
                  <p v-if="c.trace" class="traza">↳ {{ c.trace }}</p>
                  <p v-if="c.fix" class="corregir"><strong>Cómo corregir:</strong> {{ c.fix }}</p>
                </div>
              </li>
            </ul>
          </div>
        </article>
      </section>
    </template>
  </section>
</template>

<style scoped>
.panel {
  background: var(--papel);
  border: 1px solid var(--linea);
  border-radius: 6px;
  padding: 1.5rem;
  box-shadow: 0 1px 0 var(--linea);
}
h2, h3, h4 { margin: 0 0 0.5rem; color: var(--azul); }
h3 small { font-family: var(--mono); font-weight: 400; font-size: 0.75rem; color: var(--tinta-2); margin-left: 0.35rem; }
.nota { color: var(--tinta-2); font-size: 0.88rem; margin: 0.25rem 0; }
.error { color: var(--mal); font-weight: 600; }

.motor { display: grid; grid-template-columns: 1fr auto; gap: 2rem; align-items: start; }
.motor-texto p { max-width: 60ch; }
.pasos { list-style: none; margin: 0; padding: 0; min-width: 16rem; font-size: 0.92rem; }
.pasos li { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0; color: var(--tinta-2); }
.pasos li.activo { color: var(--tinta); font-weight: 600; }
.pasos li.hecho { color: var(--ok); }
.marca-paso { width: 0.8rem; height: 0.8rem; border-radius: 50%; border: 2px solid currentColor; flex: none; }
.pasos li.hecho .marca-paso { background: currentColor; }
.pasos li.activo .marca-paso { border-top-color: transparent; animation: girar 0.8s linear infinite; }
.pasos .tiempo { font-family: var(--mono); font-size: 0.8rem; padding-left: 1.4rem; }
@keyframes girar { to { transform: rotate(360deg); } }

.boton {
  display: inline-flex;
  align-items: center;
  padding: 0.55rem 1.05rem;
  border: 1px solid var(--azul);
  border-radius: 4px;
  background: var(--papel);
  color: var(--azul);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.boton:hover:not(:disabled) { background: var(--papel-2); }
.boton.primario { background: var(--azul); color: var(--papel); }
.boton.primario:hover:not(:disabled) { background: var(--azul-2); }
.boton:disabled { opacity: 0.5; cursor: not-allowed; }
.boton.chico { padding: 0.3rem 0.7rem; font-size: 0.88rem; }

.config { display: grid; grid-template-columns: 1.3fr 1fr; gap: 1.5rem; margin-bottom: 1.25rem; }
.patron { margin: 0.25rem 0; padding: 0.4rem 0.6rem; background: var(--papel-2); border-radius: 3px; overflow-x: auto; }
select { font: inherit; padding: 0.4rem; border: 1px solid var(--linea); border-radius: 4px; background: white; max-width: 100%; }
.enlace { display: inline-block; margin-left: 0.75rem; color: var(--azul-2); text-decoration: underline; cursor: pointer; font-size: 0.9rem; }
.versiones { grid-column: 1 / -1; font-size: 0.75rem; color: var(--tinta-2); }

.soltar {
  border: 2px dashed var(--azul-2);
  border-radius: 6px;
  padding: 1.75rem;
  text-align: center;
  background: rgba(244, 239, 230, 0.85);
}
.soltar.activo { background: #dfe8f0; }
.soltar p { margin: 0 0 0.6rem; }
.cola { list-style: none; padding: 0; margin: 1rem auto 0; max-width: 34rem; text-align: left; }
.cola li { display: flex; gap: 0.75rem; align-items: center; padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--linea); }
.cola .mono { flex: 1; overflow-wrap: anywhere; }
.peso { color: var(--tinta-2); font-size: 0.85rem; }
.quitar { border: 0; background: none; font-size: 1.2rem; cursor: pointer; color: var(--tinta-2); }

.acciones { display: flex; gap: 0.75rem; flex-wrap: wrap; margin: 1rem 0; }

.resultados { margin-top: 2rem; }
.resumen { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
.resumen p { margin: 0; }
.reporte { background: var(--papel); border: 1px solid var(--linea); border-left: 6px solid; border-radius: 6px; padding: 1.1rem 1.25rem; margin-bottom: 1rem; }
.reporte.ok { border-left-color: var(--ok); }
.reporte.mal { border-left-color: var(--mal); }
.reporte > header { display: flex; justify-content: space-between; gap: 1rem; align-items: start; margin-bottom: 0.5rem; }
.reporte h3 { font-size: 1rem; overflow-wrap: anywhere; }
.veredicto { text-align: right; flex: none; }
.veredicto span { display: block; font-weight: 700; padding: 0.2rem 0.7rem; border-radius: 3px; }
.ok .veredicto span { background: var(--ok-fondo); color: var(--ok); }
.mal .veredicto span { background: var(--mal-fondo); color: var(--mal); }
.veredicto small { color: var(--tinta-2); }
.grupo h4 { font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--tinta-2); margin: 0.9rem 0 0.3rem; }
.grupo > ul { list-style: none; margin: 0; padding: 0; }
.regla {
  width: 100%;
  display: grid;
  grid-template-columns: 4.2rem 3rem 1fr auto;
  gap: 0.6rem;
  align-items: center;
  padding: 0.45rem 0.4rem;
  border: 0;
  border-top: 1px solid var(--linea);
  background: none;
  font: inherit;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.regla:disabled { cursor: default; }
.estado { font-size: 0.72rem; font-weight: 700; text-align: center; padding: 0.1rem 0; border-radius: 3px; }
.pasa .estado { background: var(--ok-fondo); color: var(--ok); }
.falla .estado { background: var(--mal-fondo); color: var(--mal); }
.codigo { color: var(--tinta-2); }
.conteo { color: var(--tinta-2); font-size: 0.85rem; }
.detalle { padding: 0.2rem 0.5rem 0.8rem 7.8rem; font-size: 0.9rem; }
.incidencias { margin: 0 0 0.5rem; padding-left: 1rem; color: var(--aviso); overflow-wrap: anywhere; }
.traza { margin: 0.2rem 0; color: var(--azul-2); }
.corregir { margin: 0.2rem 0; }

@media (max-width: 720px) {
  .motor, .config { grid-template-columns: 1fr; }
  .regla { grid-template-columns: 3.8rem 2.6rem 1fr auto; }
  .detalle { padding-left: 0.5rem; }
}
</style>
