<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { PASOS_MOTOR, usarMotor } from "../lib/motorCliente";

const CLAVE_EIR_52 = "bim-lab:eir-ids:5-2:v1";
const CLAVE_ACEP_57 = "bim-lab:aceptacion:5-7:v1";

const { estado, info, errorMotor, segundos, encender, pedir, estadoPaso, apagar } = usarMotor();

const auditando = ref(false);
const error = ref("");
const archivosSubidos = ref([]);
const idsDe52 = ref(null);
const usarIdsDe52 = ref(false);
const entregas = ref([]); // { file, schema, verdict, checks, estadoCde, fechaDecision, idsUsado }
const revisor = ref("Líder BIM de la entidad");
const aviso = ref("");

onMounted(() => {
  try {
    const raw52 = localStorage.getItem(CLAVE_EIR_52);
    if (raw52) {
      const d = JSON.parse(raw52);
      if (d?.xml) idsDe52.value = { nombre: (d.salida || "CSTM-5-2.ids").split("/").pop(), texto: d.xml };
    }
    const raw57 = localStorage.getItem(CLAVE_ACEP_57);
    if (raw57) {
      const s = JSON.parse(raw57);
      if (Array.isArray(s.entregas)) entregas.value = s.entregas;
    }
  } catch {
    // ignorar
  }
});

onBeforeUnmount(() => apagar());

function guardar() {
  try {
    localStorage.setItem(
      CLAVE_ACEP_57,
      JSON.stringify({ revisor: revisor.value, entregas: entregas.value, actualizado: new Date().toISOString() }),
    );
  } catch {
    // ignorar
  }
}

function seleccionarArchivos(e) {
  archivosSubidos.value = Array.from(e.target.files || []).filter((f) => f.name.toLowerCase().endsWith(".ifc"));
}

async function revisarEntregas(conMuestras = true) {
  auditando.value = true;
  error.value = "";
  aviso.value = "";
  try {
    const archivos = conMuestras
      ? []
      : await Promise.all(archivosSubidos.value.map(async (f) => ({ nombre: f.name, datos: await f.arrayBuffer() })));
    const muestras = conMuestras ? [...info.value.muestras] : [];
    const ids = usarIdsDe52.value && idsDe52.value
      ? { nombre: idsDe52.value.nombre, texto: idsDe52.value.texto }
      : { repo: info.value.ids_default };
    const transferir = archivos.map((a) => a.datos);
    const res = await pedir({ tipo: "auditar", archivos, muestras, ids }, transferir);

    entregas.value = res.reports.map((rep) => ({
      file: rep.file,
      schema: rep.schema,
      verdict: rep.verdict,
      checks: rep.checks,
      idsUsado: res.ids,
      estadoCde: "Compartido (en revisión)",
      fechaDecision: null,
    }));
    guardar();
  } catch (e) {
    error.value = e.message;
  } finally {
    auditando.value = false;
  }
}

function autorizarPublicado(item) {
  if (item.verdict !== "PASS") return;
  item.estadoCde = "Publicado";
  item.fechaDecision = new Date().toISOString().slice(0, 16).replace("T", " ");
  guardar();
  aviso.value = `Conformidad emitida: ${item.file} pasó a estado PUBLICADO (disponible para archivo en 5.8).`;
}

function observarYDevolver(item) {
  item.estadoCde = "Devuelto a WIP (Observado)";
  item.fechaDecision = new Date().toISOString().slice(0, 16).replace("T", " ");
  guardar();
  aviso.value = `Entregable observado: ${item.file} devuelto a Trabajo en progreso con incumplimientos trazados.`;
}

function descargarActa(item) {
  const aprob = item.verdict === "PASS" && item.estadoCde === "Publicado";
  const payload = {
    tipo: aprob ? "Acta de Conformidad (Paso a Publicado · ISO 19650-2 5.7)" : "Acta de Observaciones (Devolución a WIP · ISO 19650-2 5.7)",
    revisor: revisor.value,
    archivo: item.file,
    esquemaIfc: item.schema,
    idsAplicado: item.idsUsado,
    veredictoTecnico: item.verdict,
    estadoCdeResultante: item.estadoCde,
    fechaDecision: item.fechaDecision || new Date().toISOString(),
    reglasIncumplidas: item.checks.filter((c) => !c.passed),
    totalReglas: item.checks.length,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `${aprob ? "conformidad" : "observaciones"}-${item.file.replace(/\.ifc$/i, "")}.json`,
  });
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <section class="lab-acep" aria-label="Compuerta de aceptación de la entidad (Actividad 5.7)">
    <div class="panel barra-sup">
      <div>
        <h2>Compuerta de aceptación de la entidad (Compartido → Publicado)</h2>
        <p class="nota">
          Actúa como <strong>Parte que designa</strong>: audita los entregables recibidos con el motor Python compartido. Un archivo <strong>solo puede pasar a Publicado si aprueba 100 % las reglas</strong>; de lo contrario la transición queda bloqueada y se emite un pliego de observaciones.
        </p>
      </div>
      <label class="rev-lbl">
        <span>Rol revisor</span>
        <input v-model="revisor" />
      </label>
    </div>

    <!-- Motor Pyodide -->
    <div v-if="estado !== 'listo'" class="panel motor-box">
      <div>
        <h3>Motor de verificación de la entidad (Pyodide)</h3>
        <p class="nota">Corre <code>validator.audit.audit_file</code> en tu navegador para verificar cada entregable contra <code>lab.toml</code> y el <code>.ids</code> contractual.</p>
        <button v-if="estado === 'apagado' || estado === 'error'" type="button" class="boton primario" @click="encender">
          {{ estado === "error" ? "Reintentar motor" : "Encender compuerta de aceptación (Pyodide)" }}
        </button>
        <p v-if="estado === 'error'" class="error">{{ errorMotor }}</p>
      </div>
      <ol v-if="estado === 'cargando'" class="pasos" aria-live="polite">
        <li v-for="p in PASOS_MOTOR" :key="p.id" :class="estadoPaso(p.id)">
          <span class="punto" aria-hidden="true"></span>{{ p.texto }}
        </li>
        <li class="mono tiempo">{{ segundos }} s</li>
      </ol>
    </div>

    <!-- Recepción de paquetes -->
    <div v-else class="panel">
      <h3>1. Recibir paquete de entrega en estado Compartido</h3>
      <div class="recepcion-controles">
        <label v-if="idsDe52" class="chk-inline">
          <input v-model="usarIdsDe52" type="checkbox" />
          <span>Auditar contra <code>{{ idsDe52.nombre }}</code> (generado en 5.2)</span>
        </label>
        <div class="btn-grp">
          <button type="button" class="boton primario" :disabled="auditando" @click="revisarEntregas(true)">
            {{ auditando ? "Auditando entrega…" : "Recibir y auditar entregas de ejemplo (2 IFC)" }}
          </button>
          <label class="boton">
            <input type="file" accept=".ifc" multiple hidden @change="seleccionarArchivos" />
            {{ archivosSubidos.length ? `${archivosSubidos.length} .ifc elegido(s)` : "Subir .ifc recibido(s)" }}
          </label>
          <button
            v-if="archivosSubidos.length"
            type="button"
            class="boton"
            :disabled="auditando"
            @click="revisarEntregas(false)"
          >
            Auditar archivos subidos
          </button>
        </div>
      </div>
      <p v-if="error" class="error">{{ error }}</p>
    </div>

    <p v-if="aviso" class="aviso-ok" role="status" aria-live="polite">{{ aviso }}</p>

    <!-- Bandeja de decisión -->
    <div v-if="entregas.length" class="bandeja">
      <article
        v-for="item in entregas"
        :key="item.file"
        class="panel tarjeta-ent"
        :class="item.verdict === 'PASS' ? 't-ok' : 't-mal'"
      >
        <header class="ent-cab">
          <div>
            <h3 class="mono">{{ item.file }}</h3>
            <p class="nota">
              Esquema {{ item.schema || "desconocido" }} · IDS <code>{{ item.idsUsado }}</code> ·
              {{ item.checks.filter((c) => c.passed).length }}/{{ item.checks.length }} reglas cumplidas
            </p>
          </div>
          <div class="badges-ent">
            <span class="pill" :class="item.verdict === 'PASS' ? 'p-ok' : 'p-mal'">
              {{ item.verdict === "PASS" ? "[APROBADO · CUMPLE EIR]" : "[RECHAZADO · BLOQUEADO]" }}
            </span>
            <span class="estado-cde mono" :class="{ pub: item.estadoCde === 'Publicado', obs: item.estadoCde.includes('Observado') }">
              {{ item.estadoCde }}
            </span>
          </div>
        </header>

        <ul v-if="item.verdict !== 'PASS'" class="fallos">
          <li v-for="c in item.checks.filter((x) => !x.passed)" :key="c.code">
            <strong class="mono">[FAIL] {{ c.code }}</strong> {{ c.name }}
            <span v-if="c.trace" class="traza"> — {{ c.trace }}</span>
            <span v-if="c.fix" class="fix"> (Cómo corregir: {{ c.fix }})</span>
          </li>
        </ul>

        <div class="acciones-ent">
          <button
            type="button"
            class="boton primario chico"
            :disabled="item.verdict !== 'PASS' || item.estadoCde === 'Publicado'"
            @click="autorizarPublicado(item)"
          >
            {{
              item.estadoCde === "Publicado"
                ? "Ya autorizado en Publicado"
                : item.verdict === "PASS"
                  ? "Autorizar paso a Publicado"
                  : "Paso a Publicado bloqueado (FAIL)"
            }}
          </button>

          <button
            v-if="item.verdict !== 'PASS'"
            type="button"
            class="boton chico peligro"
            @click="observarYDevolver(item)"
          >
            Observar y devolver a WIP
          </button>

          <button type="button" class="boton chico" @click="descargarActa(item)">
            {{ item.verdict === "PASS" ? "Descargar Acta de Conformidad (.json)" : "Descargar Acta de Observaciones (.json)" }}
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.lab-acep { display: grid; gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.35rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.rev-lbl { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.78rem; font-weight: 600; color: var(--tinta-2); min-width: 14rem; }
.rev-lbl input { font: inherit; padding: 0.38rem 0.5rem; border: 1px solid var(--linea); border-radius: 4px; background: white; color: var(--tinta); }

.motor-box { display: grid; grid-template-columns: 1fr auto; gap: 1.25rem; align-items: start; }
.motor-box .boton { margin-top: 0.7rem; }
.pasos { list-style: none; margin: 0; padding: 0; min-width: 14rem; font-size: 0.88rem; }
.pasos li { display: flex; align-items: center; gap: 0.55rem; padding: 0.25rem 0; color: var(--tinta-2); }
.pasos li.activo { color: var(--tinta); font-weight: 700; }
.pasos li.hecho { color: var(--ok); }
.punto { width: 0.75rem; height: 0.75rem; border-radius: 50%; border: 2px solid currentColor; flex: none; }
.pasos li.hecho .punto { background: currentColor; }
.tiempo { font-size: 0.78rem; padding-left: 1.3rem; }

.recepcion-controles { display: grid; gap: 0.75rem; margin-top: 0.7rem; }
.chk-inline { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.9rem; cursor: pointer; }
.btn-grp { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.error { color: var(--mal); font-weight: 600; margin: 0.65rem 0 0; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; font-size: 0.9rem; }

.bandeja { display: grid; gap: 1rem; }
.tarjeta-ent { border-left: 6px solid; }
.t-ok { border-left-color: var(--ok); }
.t-mal { border-left-color: var(--mal); }
.ent-cab { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.75rem; }
.badges-ent { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
.pill { padding: 0.18rem 0.55rem; border-radius: 3px; font-family: var(--mono); font-size: 0.74rem; font-weight: 700; }
.p-ok { background: var(--ok-fondo); color: var(--ok); }
.p-mal { background: var(--mal-fondo); color: var(--mal); }
.estado-cde { padding: 0.18rem 0.55rem; border-radius: 3px; font-size: 0.75rem; font-weight: 700; background: var(--azul-suave); color: var(--azul); }
.estado-cde.pub { background: var(--ok); color: var(--papel); }
.estado-cde.obs { background: var(--aviso-fondo); color: var(--aviso); }

.fallos { margin: 0 0 0.85rem; padding-left: 1.15rem; font-size: 0.88rem; }
.fallos li { margin: 0.3rem 0; }
.traza { color: var(--azul-2); }
.fix { color: var(--tinta-2); }

.acciones-ent { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.peligro { border-color: var(--mal); color: var(--mal); }
.peligro:hover:not(:disabled) { background: var(--mal-fondo); }

@media (max-width: 720px) {
  .motor-box { grid-template-columns: 1fr; }
}
</style>
