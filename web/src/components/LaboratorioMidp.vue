<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { CONVENCIONES, DISCIPLINAS, MIDP_CSTM } from "../data/proyectos";
import { usarMotor } from "../lib/motorCliente";
import { CLAVES, descargar, guardar, leer } from "../lib/navegador";
import { aToml } from "../lib/toml";

const { estado, segundos, errorMotor, encender, pedir } = usarMotor();
const clonar = (x) => JSON.parse(JSON.stringify(x));

const bepConfirmado = ref(false);
const bepVersion = ref("v1.0 — Contractual");
const gestorBim = ref("Gestor BIM designado (Consultor)");
const filtroDisciplina = ref("TODAS");
const filtroHito = ref("TODOS");
const meta = ref(clonar(MIDP_CSTM.meta));
const entregables = ref(clonar(MIDP_CSTM.entregable));
const aviso = ref("");
const error = ref("");
const avisosImportacion = ref([]);
const infoPreBep = ref(null);

onMounted(() => {
  const p53 = leer(CLAVES.prebep);
  if (p53) infoPreBep.value = { ofertante: p53.ofertante, totalResp: p53.respuestas?.length ?? 0 };
  const s = leer(CLAVES.midp);
  if (!s?.entregables?.length) return;
  bepConfirmado.value = s.bepConfirmado;
  bepVersion.value = s.bepVersion;
  gestorBim.value = s.gestorBim;
  meta.value = s.meta;
  entregables.value = s.entregables;
});
watch(
  [bepConfirmado, bepVersion, gestorBim, meta, entregables],
  () =>
    guardar(CLAVES.midp, {
      bepConfirmado: bepConfirmado.value,
      bepVersion: bepVersion.value,
      gestorBim: gestorBim.value,
      meta: meta.value,
      entregables: entregables.value,
    }),
  { deep: true },
);

const esCaso = computed(() => meta.value.proyecto === MIDP_CSTM.meta.proyecto);
const nombreComponente = (e) => MIDP_CSTM.componentes[e.componente] ?? "";
const hitosDe = (e) => e.hitos ?? (e.hito ? [e.hito] : []);
const hitos = computed(() => [...new Set(entregables.value.flatMap(hitosDe))].sort());
const disciplinas = computed(() => {
  const cuenta = new Map();
  for (const e of entregables.value) cuenta.set(e.disciplina, (cuenta.get(e.disciplina) ?? 0) + 1);
  return [...cuenta].map(([cod, n]) => ({ cod, n, nombre: esCaso.value ? DISCIPLINAS[cod] : "" }));
});
const filtrados = computed(() =>
  entregables.value.filter(
    (e) => (filtroDisciplina.value === "TODAS" || e.disciplina === filtroDisciplina.value) && (filtroHito.value === "TODOS" || hitosDe(e).includes(filtroHito.value)),
  ),
);

/** Mismo criterio que N01: cada campo debe cumplir su patrón completo. */
function campoQueFalla(contenedor) {
  const { separator, fields, rules } = CONVENCIONES.CSTM;
  const partes = contenedor.split(separator);
  if (partes.length !== fields.length) return `tiene ${partes.length} campos y la convención pide ${fields.length}`;
  const i = fields.findIndex((c, n) => rules[c] && !new RegExp(`^(?:${rules[c]})$`).test(partes[n]));
  return i < 0 ? null : `el campo ${fields[i]} no admite «${partes[i]}»`;
}

const errores = computed(() => {
  const lista = [];
  const vistos = new Map();
  for (const e of entregables.value) {
    const quien = e.edt ? `EDT ${e.edt}` : e.titulo;
    const contenedor = (e.contenedor ?? "").trim();
    if (!contenedor) lista.push(`${quien}: falta el código de contenedor.`);
    else {
      vistos.set(contenedor, (vistos.get(contenedor) ?? 0) + 1);
      const falla = esCaso.value && campoQueFalla(contenedor);
      if (falla) lista.push(`${quien}: ${contenedor} ${falla}.`);
    }
    if (!e.responsable?.trim()) lista.push(`${quien}: falta el responsable.`);
    if (!hitosDe(e).length) lista.push(`${quien}: falta el hito de entrega.`);
  }
  for (const [c, n] of vistos) if (n > 1) lista.push(`${c} está asignado a ${n} entregables.`);
  return lista;
});
const componentes = computed(() => new Set(entregables.value.map((e) => e.componente).filter(Boolean)).size);

function restaurar() {
  meta.value = clonar(MIDP_CSTM.meta);
  entregables.value = clonar(MIDP_CSTM.entregable);
  filtroDisciplina.value = "TODAS";
  filtroHito.value = "TODOS";
  avisosImportacion.value = [];
  error.value = "";
  aviso.value = "Se restauró el MIDP del caso CSTM, con sus 29 entregables.";
}

async function importar(ev) {
  const f = ev.target.files?.[0];
  ev.target.value = "";
  if (!f) return;
  error.value = aviso.value = "";
  avisosImportacion.value = [];
  try {
    const { datos } = await pedir("importar_mef", { formato: "midp", archivo: { nombre: f.name, datos: await f.arrayBuffer() } });
    meta.value = datos.meta;
    entregables.value = datos.entregable;
    avisosImportacion.value = datos.avisos;
    filtroDisciplina.value = "TODAS";
    filtroHito.value = "TODOS";
    aviso.value = `Se importaron ${datos.entregable.length} entregables de ${f.name}.`;
  } catch (e) {
    error.value = e.message;
  }
}

function exportarCsv() {
  const celda = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = entregables.value.map((e) => [e.edt, nombreComponente(e), e.titulo, e.disciplina, e.responsable, hitosDe(e).join("; "), e.dias, e.formato, e.contenedor, e.loin]);
  const cabecera = ["EDT", "Componente", "Paquete", "Disciplina", "Responsable", "Hito", "Duracion_dias", "Formato", "Contenedor_EDC", "LOIN"];
  descargar(`${meta.value.proyecto}-MIDP.csv`, "\ufeff" + [cabecera, ...filas].map((f) => f.map(celda).join(",")).join("\n"), "text/csv;charset=utf-8");
}
const exportarToml = () =>
  descargar(
    `${meta.value.proyecto}-midp.toml`,
    aToml({ meta: meta.value, entregable: entregables.value }, "MIDP exportado de bim-lab (Actividad 5.4)\nDecláralo en tu archivo de reglas como [midp] archivo = \"requisitos/…-midp.toml\""),
    "text/plain;charset=utf-8",
  );
</script>

<template>
  <section class="lab-midp" aria-label="BEP confirmado y programación TIDP/MIDP desde la EDT">
    <div class="panel barra-sup">
      <div>
        <h2>BEP confirmado y programación de entregas (MIDP y TIDP)</h2>
        <p class="nota">
          Consolida los <strong>TIDP</strong> de cada disciplina en el <strong>MIDP</strong>. Parte del caso ficticio <strong>CS I-4 Tingo María</strong>
          (un entregable por cada paquete de la EDT) o importa el tuyo.
        </p>
        <p class="nota">
          Acepta los formatos N° 08 (MIDP) y N° 09 (TIDP) del Plan BIM Perú, que se descargan de
          <a href="https://mef.gob.pe/planbimperu/recursosbim.html" rel="noopener noreferrer">la web del MEF</a>. El archivo no sale de tu equipo.
        </p>
      </div>
      <div class="acciones-sup">
        <label v-if="estado === 'listo'" class="boton chico">
          <input type="file" accept=".xlsx" class="archivo" @change="importar" />Importar formato oficial (.xlsx)
        </label>
        <button v-else type="button" class="boton chico" :disabled="estado === 'cargando'" @click="encender">
          {{ estado === "cargando" ? `Preparando el lector… ${segundos} s` : "Importar un formato oficial (.xlsx)" }}
        </button>
        <button type="button" class="boton chico" @click="restaurar">Volver al caso CSTM</button>
        <button type="button" class="boton chico" :disabled="!!errores.length" @click="exportarCsv">Descargar .csv</button>
        <button type="button" class="boton primario chico" :disabled="!!errores.length" @click="exportarToml">Descargar .toml para el validador</button>
      </div>
    </div>

    <p v-if="estado === 'listo' && !aviso && !error" class="nota" role="status">El lector de Excel está listo: ya puedes elegir tu archivo.</p>
    <p v-if="aviso" class="aviso-ok" role="status">{{ aviso }}</p>
    <p v-if="error || errorMotor" class="aviso-mal" role="alert">{{ error || errorMotor }}</p>
    <ul v-if="avisosImportacion.length" class="panel avisos">
      <li v-for="a in avisosImportacion" :key="a">{{ a }}</li>
    </ul>

    <!-- Confirmación del BEP contractual -->
    <div class="panel bep-box">
      <div class="bep-cab">
        <div>
          <h3>1. Confirmación del BEP contractual (5.4.1)</h3>
          <p v-if="infoPreBep" class="nota">
            Pre-BEP cargado desde 5.3: <strong>{{ infoPreBep.ofertante }}</strong> ({{ infoPreBep.totalResp }} requisitos EIR respondidos).
          </p>
          <p v-else class="nota">Puedes completar primero tu Pre-BEP en 5.3 o confirmar directamente la línea base contractual del caso CSTM.</p>
        </div>
        <label class="check-confirmar">
          <input v-model="bepConfirmado" type="checkbox" />
          <span><strong>BEP contractual confirmado por la entidad</strong></span>
        </label>
      </div>
      <div class="grid-2">
        <label>
          <span>Versión de línea base del BEP</span>
          <input v-model="bepVersion" />
        </label>
        <label>
          <span>Gestor BIM responsable del MIDP</span>
          <input v-model="gestorBim" />
        </label>
      </div>
    </div>

    <!-- Indicadores y auditoría de consistencia del MIDP -->
    <div class="resumen-midp">
      <div class="panel stat">
        <span class="etq">Entregables programados</span>
        <strong>{{ entregables.length }}</strong>
        <small>{{ componentes ? `${componentes} componentes de la EDT` : `${hitos.length} hitos` }}</small>
      </div>
      <div class="panel stat">
        <span class="etq">Estado del BEP</span>
        <strong>{{ bepConfirmado ? "Confirmado" : "Borrador" }}</strong>
        <small>{{ bepVersion }}</small>
      </div>
      <div class="panel stat" :class="errores.length ? 'st-mal' : 'st-ok'">
        <span class="etq">Integridad del MIDP</span>
        <strong>{{ errores.length ? `${errores.length} por corregir` : "Completo" }}</strong>
        <small>{{ errores[0] ?? "Códigos únicos y con la convención, hitos y responsables completos" }}</small>
      </div>
    </div>

    <!-- Filtros TIDP / MIDP -->
    <div class="panel">
      <div class="filtros-cab">
        <div>
          <h3>2. Vista {{ filtroDisciplina === "TODAS" ? "MIDP consolidado" : `TIDP · Disciplina ${filtroDisciplina}` }} ({{ filtrados.length }} entregables)</h3>
          <p class="nota">Filtra por disciplina para inspeccionar cada TIDP individual o deja "Todas" para ver el MIDP completo.</p>
        </div>
        <div class="selectores">
          <label class="inline-lbl">
            <span>TIDP / Disciplina</span>
            <select v-model="filtroDisciplina">
              <option value="TODAS">Todas (MIDP completo · {{ entregables.length }})</option>
              <option v-for="d in disciplinas" :key="d.cod" :value="d.cod">{{ d.cod }}{{ d.nombre && ` · ${d.nombre}` }} ({{ d.n }})</option>
            </select>
          </label>
          <label class="inline-lbl">
            <span>Hito</span>
            <select v-model="filtroHito">
              <option value="TODOS">Todos los hitos</option>
              <option v-for="h in hitos" :key="h" :value="h">{{ h }}</option>
            </select>
          </label>
        </div>
      </div>

      <div class="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>EDT</th>
              <th>Entregable</th>
              <th>Disc.</th>
              <th>Hito</th>
              <th>Responsable</th>
              <th>Contenedor</th>
              <th>Formato y LOIN</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(e, i) in filtrados" :key="i">
              <td class="mono cod-col">{{ e.edt ?? e.referencia ?? "-" }}</td>
              <td>
                <strong>{{ e.titulo }}</strong>
                <div class="sub">{{ nombreComponente(e) || e.paquete }}</div>
              </td>
              <td class="mono">{{ e.disciplina }}</td>
              <td>
                <span v-if="e.hitos">{{ e.hitos.join(", ") }}</span>
                <select v-else v-model="e.hito" :aria-label="`Hito de ${e.titulo}`" class="hito-sel">
                  <option v-for="h in hitos" :key="h" :value="h">{{ h }}</option>
                </select>
              </td>
              <td><input v-model="e.responsable" :aria-label="`Responsable de ${e.titulo}`" /></td>
              <td><input v-model="e.contenedor" :aria-label="`Contenedor de ${e.titulo}`" class="mono cont-in" /></td>
              <td>
                <span class="mono fmt">{{ e.formato }}</span>
                <div class="sub">{{ e.loin }}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lab-midp { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.4rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.acciones-sup { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; font-size: 0.9rem; }
.aviso-mal { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--mal-fondo); color: var(--mal); font-weight: 600; font-size: 0.9rem; }
.avisos { margin: 0; padding-left: 2.2rem; border-left: 5px solid var(--aviso); font-size: 0.9rem; }

.bep-cab { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.85rem; }
.check-confirmar {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.75rem;
  border: 1px solid var(--azul);
  border-radius: 4px;
  background: var(--papel-claro);
  color: var(--azul);
  cursor: pointer;
}
.check-confirmar input { width: auto; accent-color: var(--azul); }

.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
label:where(:not(.boton)) { display: flex; flex-direction: column; gap: 0.22rem; font-size: 0.8rem; font-weight: 600; color: var(--tinta-2); }
input:where(:not(.archivo)), select {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.35rem 0.48rem;
  width: 100%;
}

.resumen-midp { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.stat { display: flex; flex-direction: column; gap: 0.2rem; }
.stat .etq { font-size: 0.85rem; color: var(--tinta-2); }
.stat strong { font-size: 1.25rem; color: var(--azul); }
.stat small { font-size: 0.82rem; color: var(--tinta-2); }
.st-ok { border-left: 5px solid var(--ok); }
.st-ok strong { color: var(--ok); }
.st-mal { border-left: 5px solid var(--mal); }
.st-mal strong { color: var(--mal); }

.filtros-cab { display: flex; justify-content: space-between; align-items: end; flex-wrap: wrap; gap: 0.85rem; margin-bottom: 1rem; }
.selectores { display: flex; flex-wrap: wrap; gap: 0.65rem; }
.inline-lbl { min-width: 12rem; }

.tabla-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
th, td { text-align: left; padding: 0.5rem 0.45rem; border-bottom: 1px solid var(--linea); vertical-align: top; }
th { background: var(--papel-2); color: var(--azul); font-family: var(--mono); font-size: 0.73rem; text-transform: uppercase; }
.cod-col { font-weight: 700; color: var(--azul); white-space: nowrap; }
.sub { font-size: 0.76rem; color: var(--tinta-2); margin-top: 0.15rem; }
.hito-sel { min-width: 5.2rem; }
.cont-in { min-width: 14.5rem; font-size: 0.8rem; }
.fmt { font-weight: 600; font-size: 0.78rem; color: var(--azul); }

@media (max-width: 820px) {
  .grid-2, .resumen-midp { grid-template-columns: 1fr; }
}
</style>
