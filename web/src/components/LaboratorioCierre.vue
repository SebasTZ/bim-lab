<script setup>
import { computed, onMounted, ref, watch } from "vue";

import { CLAVES, descargar, guardar, leer } from "../lib/navegador";

const CONTENEDORES_BASE = [
  { codigo: "CSTM-CONS-ZZ-ZZ-RP-G-0001", descripcion: "Estudios básicos: topografía y suelos", estado: "Publicado", pasaAim: false },
  { codigo: "CSTM-CONS-B01-ZZ-M3-A-0001", descripcion: "Modelo de arquitectura (UPSS y ambientes)", estado: "Publicado", pasaAim: true },
  { codigo: "CSTM-CONS-B01-ZZ-M3-S-0001", descripcion: "Modelo estructural (edificación esencial)", estado: "Publicado", pasaAim: true },
  { codigo: "CSTM-CONS-B01-ZZ-M3-M-0001", descripcion: "Redes de gases medicinales y climatización", estado: "Publicado", pasaAim: true },
  { codigo: "CSTM-CONS-B01-ZZ-M3-Y-0001", descripcion: "Equipamiento biomédico y mobiliario", estado: "Publicado", pasaAim: true },
  { codigo: "CSTM-CONS-ZZ-ZZ-SH-Q-0001", descripcion: "Metrados trazables y presupuesto", estado: "Publicado", pasaAim: false },
];

const KPIS_BASE = [
  { cod: "KPI-01", nombre: "Cumplimiento del MIDP en fecha", formula: "(Entregas en fecha / programadas) × 100", meta: 90, alerta: 75, actual: 93, unidad: "%" },
  // KPI-02 y KPI-03 se recalculan con las revisiones de 5.7, si las hay
  { cod: "KPI-02", nombre: "Contenedores aceptados en primera revisión", formula: "(Aceptados sin observación / revisados) × 100", meta: 80, alerta: 60, actual: 83, unidad: "%" },
  { cod: "KPI-03", nombre: "Cumplimiento de reglas del validador", formula: "(Reglas cumplidas / reglas verificadas) × 100", meta: 100, alerta: 90, actual: 100, unidad: "%" },
  { cod: "KPI-04", nombre: "Interferencias críticas cerradas (BCF)", formula: "(Interferencias críticas cerradas / detectadas) × 100", meta: 95, alerta: 80, actual: 100, unidad: "%" },
];

const LECCIONES_BASE = [
  {
    id: "LA-01",
    actividad: "5.2",
    hallazgo: "Generar el .ids desde una matriz TOML evitó discrepancias entre el EIR textual y la validación automática.",
    accionFutura: "Mantener el patrón matriz maestra → generar_ids.py --check en todos los expedientes técnicos futuros.",
  },
  {
    id: "LA-02",
    actividad: "5.5",
    hallazgo: "Las pruebas piloto de exportación revelaron que muros salían como IfcWallStandardCase sin Pset_WallCommon.",
    accionFutura: "Incluir la lista de clases equivalentes en el EIR y obligar prueba piloto en la semana 1.",
  },
  {
    id: "LA-03",
    actividad: "5.7",
    hallazgo: "Bloquear el paso a Publicado ante cualquier FAIL redujo observaciones en la etapa de presupuesto y metrados.",
    accionFutura: "Conservar el mismo validador automático como requisito previo a cada conformidad de pago.",
  },
];

const clonar = (x) => JSON.parse(JSON.stringify(x));

const contenedores = ref(clonar(CONTENEDORES_BASE));
const kpis = ref(clonar(KPIS_BASE));
const lecciones = ref(clonar(LECCIONES_BASE));
const nuevaAct = ref("5.1");
const nuevoHallazgo = ref("");
const nuevaAccion = ref("");
const aviso = ref("");

const porcentaje = (parte, total) => Math.round((parte / total) * 100);

onMounted(() => {
  const guardado = leer(CLAVES.cierre);
  if (guardado?.contenedores?.length) {
    contenedores.value = guardado.contenedores;
    kpis.value = guardado.kpis;
    lecciones.value = guardado.lecciones;
  }

  const revisiones = Object.values(leer(CLAVES.aceptacion)?.revisiones ?? {});
  if (!revisiones.length) return;
  for (const r of revisiones) {
    const codigo = r.file.replace(/\.ifc$/i, "");
    if (r.estado === "Publicado" && !contenedores.value.some((c) => c.codigo === codigo)) {
      contenedores.value.unshift({ codigo, descripcion: `Autorizado en 5.7 con ${r.ids}`, estado: "Publicado", pasaAim: true });
    }
  }
  const suma = (campo) => revisiones.reduce((n, r) => n + r[campo], 0);
  const calculados = {
    "KPI-02": porcentaje(revisiones.filter((r) => r.primera === "PASS").length, revisiones.length),
    "KPI-03": porcentaje(suma("cumplidas"), suma("total")),
  };
  for (const k of kpis.value) {
    if (k.cod in calculados) Object.assign(k, { actual: calculados[k.cod], calculado: revisiones.length });
  }
});

watch(
  [contenedores, kpis, lecciones],
  () => guardar(CLAVES.cierre, { contenedores: contenedores.value, kpis: kpis.value, lecciones: lecciones.value }),
  { deep: true },
);

function archivarUno(c) {
  c.estado = "Archivado";
  aviso.value = `${c.codigo} archivado en el registro histórico del PIM.`;
}

function archivarTodos() {
  for (const c of contenedores.value) c.estado = "Archivado";
  aviso.value = `Todos los contenedores (${contenedores.value.length}) pasaron a estado Archivado.`;
}

const pctArchivo = computed(() => {
  if (!contenedores.value.length) return 0;
  const n = contenedores.value.filter((c) => c.estado === "Archivado").length;
  return Math.round((n / contenedores.value.length) * 100);
});

const totalAim = computed(() => contenedores.value.filter((c) => c.pasaAim && c.estado === "Archivado").length);

function semaforo(k) {
  const v = Number(k.actual) || 0;
  if (v >= k.meta) return { etq: "[ÓPTIMO]", css: "s-ok" };
  if (v < k.alerta) return { etq: "[ALERTA]", css: "s-mal" };
  return { etq: "[PRECAUCIÓN]", css: "s-aviso" };
}

function agregarLeccion() {
  if (!nuevoHallazgo.value.trim() || !nuevaAccion.value.trim()) return;
  lecciones.value.push({
    id: `LA-${String(lecciones.value.length + 1).padStart(2, "0")}`,
    actividad: nuevaAct.value,
    hallazgo: nuevoHallazgo.value.trim(),
    accionFutura: nuevaAccion.value.trim(),
  });
  nuevoHallazgo.value = "";
  nuevaAccion.value = "";
  aviso.value = "Lección aprendida registrada.";
}

function exportarCierre() {
  const payload = {
    documento: "Cierre de gestión de la información (ISO 19650-2 · 5.8)",
    caso: "CS I-4 Tingo María (CSTM · CUI 2550234 ficticio)",
    clase: "DIDACTICO",
    archivoPim: { porcentajeArchivado: pctArchivo.value, contenedoresTransferidosAim: totalAim.value, contenedores: contenedores.value },
    kpisCalidad: kpis.value,
    leccionesAprendidas: lecciones.value,
  };
  descargar("CSTM-Cierre-5-8.json", JSON.stringify(payload, null, 2), "application/json");
  aviso.value = "CSTM-Cierre-5-8.json descargado.";
}
</script>

<template>
  <section class="lab-cierre" aria-label="Archivo del modelo, tablero de KPIs y lecciones aprendidas">
    <div class="panel barra-sup">
      <div>
        <h2>Cierre del proyecto: archivo PIM → AIM, KPIs y lecciones aprendidas</h2>
        <p class="nota">
          Transfiere los contenedores publicados al estado <strong>Archivado</strong> (5.8.1), evalúa los <strong>KPIs de calidad de información</strong> y documenta las <strong>lecciones aprendidas</strong> (5.8.2) para mejorar el siguiente proyecto desde 5.1.
        </p>
      </div>
      <div class="btn-grp">
        <button type="button" class="boton chico" @click="archivarTodos">Archivar todo el PIM</button>
        <button type="button" class="boton primario chico" @click="exportarCierre">Exportar cierre (.json)</button>
      </div>
    </div>

    <p v-if="aviso" class="aviso-ok" role="status" aria-live="polite">{{ aviso }}</p>

    <!-- 1. Archivo PIM -> AIM -->
    <section class="panel">
      <div class="cab-sec">
        <div>
          <h3>1. Archivo del Modelo de Información del Proyecto (Publicado → Archivado)</h3>
          <p class="nota">
            Avance de archivo: <strong>{{ pctArchivo }} %</strong> · Contenedores marcados para operación del activo (AIM): <strong>{{ totalAim }}</strong>
          </p>
        </div>
      </div>

      <div class="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>Contenedor</th>
              <th>Contenido</th>
              <th>Transferencia AIM</th>
              <th>Estado CDE</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in contenedores" :key="c.codigo">
              <td class="mono cod-col">{{ c.codigo }}</td>
              <td>{{ c.descripcion }}</td>
              <td>
                <label class="chk-inline">
                  <input v-model="c.pasaAim" type="checkbox" />
                  <span>{{ c.pasaAim ? "Insumo AIM" : "Solo archivo PIM" }}</span>
                </label>
              </td>
              <td>
                <span class="st-pill mono" :class="c.estado === 'Archivado' ? 'st-arch' : 'st-pub'">
                  {{ c.estado }}
                </span>
              </td>
              <td>
                <button
                  type="button"
                  class="boton chico"
                  :disabled="c.estado === 'Archivado'"
                  @click="archivarUno(c)"
                >
                  {{ c.estado === "Archivado" ? "Archivado" : "Pasar a Archivado" }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 2. Tablero de KPIs de calidad -->
    <section class="panel">
      <h3>2. Tablero de KPIs de calidad de información (editable)</h3>
      <p class="nota">Ajusta el valor obtenido para probar los umbrales de control (<code>ÓPTIMO</code> / <code>PRECAUCIÓN</code> / <code>ALERTA</code>).</p>
      <div class="kpis-grid">
        <article v-for="k in kpis" :key="k.cod" class="kpi-card">
          <div class="kpi-top">
            <span class="mono k-cod">{{ k.cod }}</span>
            <span class="sem mono" :class="semaforo(k).css">{{ semaforo(k).etq }}</span>
          </div>
          <h4>{{ k.nombre }}</h4>
          <p class="formula">{{ k.formula }}</p>
          <div class="barra-bg" aria-hidden="true">
            <div class="barra-fill" :class="semaforo(k).css" :style="{ width: `${Math.min(100, Math.max(0, k.actual))}%` }"></div>
          </div>
          <div class="kpi-foot">
            <label class="val-lbl">
              <span>Obtenido ({{ k.unidad }})</span>
              <input v-model.number="k.actual" type="number" min="0" max="100" class="mono" />
            </label>
            <span class="meta-txt">{{ k.calculado ? `Calculado con ${k.calculado} revisión(es) de 5.7` : "Valor de ejemplo, editable" }}</span>
            <span class="meta-txt mono">Meta ≥ {{ k.meta }}{{ k.unidad }} · Alerta &lt; {{ k.alerta }}{{ k.unidad }}</span>
          </div>
        </article>
      </div>
    </section>

    <!-- 3. Lecciones aprendidas -->
    <section class="panel">
      <h3>3. Lecciones aprendidas para el siguiente ciclo (5.8.2)</h3>
      <ul class="lista-la">
        <li v-for="l in lecciones" :key="l.id">
          <span class="mono la-cod">{{ l.id }} · Act. {{ l.actividad }}</span>
          <p><strong>Hallazgo:</strong> {{ l.hallazgo }}</p>
          <p><strong>Mejora para próximos proyectos:</strong> {{ l.accionFutura }}</p>
        </li>
      </ul>

      <form class="form-la" @submit.prevent="agregarLeccion">
        <label>
          <span>Actividad relacionada</span>
          <select v-model="nuevaAct">
            <option v-for="a in ['5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7', '5.8']" :key="a" :value="a">{{ a }}</option>
          </select>
        </label>
        <label>
          <span>Hallazgo observado</span>
          <input v-model="nuevoHallazgo" placeholder="Ej. Se repitieron observaciones en el campo nivel de la nomenclatura" />
        </label>
        <label>
          <span>Acción de mejora para 5.1 / 5.2 futuros</span>
          <input v-model="nuevaAccion" placeholder="Ej. Incluir tabla de códigos de nivel en la plantilla de movilización" />
        </label>
        <button type="submit" class="boton primario chico" :disabled="!nuevoHallazgo.trim() || !nuevaAccion.trim()">
          + Registrar lección
        </button>
      </form>
    </section>
  </section>
</template>

<style scoped>
.lab-cierre { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.45rem; font-size: 1.05rem; }
h4 { margin: 0.25rem 0; font-size: 0.96rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.btn-grp { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; font-size: 0.9rem; }

.tabla-wrap { overflow-x: auto; margin-top: 0.85rem; }
table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
th, td { text-align: left; padding: 0.5rem; border-bottom: 1px solid var(--linea); vertical-align: middle; }
th { background: var(--papel-2); color: var(--azul); font-family: var(--mono); font-size: 0.74rem; text-transform: uppercase; }
.cod-col { font-weight: 700; color: var(--azul); white-space: nowrap; }
.chk-inline { display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; }
.st-pill { padding: 0.16rem 0.5rem; border-radius: 3px; font-size: 0.74rem; font-weight: 700; }
.st-pub { background: var(--ok-fondo); color: var(--ok); }
.st-arch { background: var(--azul); color: var(--papel); }

.kpis-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; margin-top: 0.85rem; }
.kpi-card { border: 1px solid var(--linea); border-radius: 5px; padding: 0.85rem; background: var(--papel-claro); }
.kpi-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
.k-cod { font-size: 0.76rem; font-weight: 700; color: var(--tinta-2); }
.sem { font-size: 0.72rem; font-weight: 700; padding: 0.12rem 0.45rem; border-radius: 3px; }
.sem.s-ok { background: var(--ok-fondo); color: var(--ok); }
.sem.s-aviso { background: var(--aviso-fondo); color: var(--aviso); }
.sem.s-mal { background: var(--mal-fondo); color: var(--mal); }
.formula { margin: 0 0 0.55rem; font-size: 0.8rem; color: var(--tinta-2); }
.barra-bg { height: 0.5rem; background: var(--papel-2); border-radius: 999px; overflow: hidden; margin-bottom: 0.65rem; }
.barra-fill { height: 100%; border-radius: 999px; }
.barra-fill.s-ok { background: var(--ok); }
.barra-fill.s-aviso { background: var(--aviso); }
.barra-fill.s-mal { background: var(--mal); }
.kpi-foot { display: flex; justify-content: space-between; align-items: end; flex-wrap: wrap; gap: 0.5rem; }
.val-lbl { display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.76rem; font-weight: 600; color: var(--tinta-2); }
.val-lbl input { width: 5.5rem; padding: 0.3rem 0.45rem; border: 1px solid var(--linea); border-radius: 4px; background: white; }
.meta-txt { font-size: 0.76rem; color: var(--tinta-2); }

.lista-la { list-style: none; margin: 0.6rem 0 1rem; padding: 0; display: grid; gap: 0.65rem; }
.lista-la li { border: 1px solid var(--linea); border-left: 4px solid var(--azul); border-radius: 4px; padding: 0.7rem 0.85rem; background: var(--papel-claro); font-size: 0.9rem; }
.lista-la p { margin: 0.2rem 0; }
.la-cod { font-size: 0.76rem; font-weight: 700; color: var(--azul); }

.form-la { display: grid; grid-template-columns: 8rem 1fr 1fr auto; gap: 0.65rem; align-items: end; }
.form-la label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.78rem; font-weight: 600; color: var(--tinta-2); }
.form-la input, .form-la select { font: inherit; padding: 0.38rem 0.5rem; border: 1px solid var(--linea); border-radius: 4px; background: white; width: 100%; }

@media (max-width: 820px) {
  .kpis-grid, .form-la { grid-template-columns: 1fr; }
}
</style>
