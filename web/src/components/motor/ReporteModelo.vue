<script setup lang="ts">
// Resultado de un archivo: veredicto, reglas por capa, observaciones por elemento y visor 3D.
import { computed, defineAsyncComponent, ref } from "vue";
import type { Comparacion, Observacion, Regla, Reporte } from "../../lib/tipos";

const VisorIfc = defineAsyncComponent(() => import("./VisorIfc.vue"));
const VISIBLES = 8;
const SIN_CUERPO = new Set(["IfcProject", "IfcSite", "IfcBuilding", "IfcBuildingStorey"]);
const CAPAS = {
  contenedor: "Capa 1 · Contenedor: nombre, plan de entregas y lectura del archivo",
  ids: "Capa 2 · Contenido: reglas del IDS, elemento por elemento",
  coherencia: "Capa 3 · Coherencia: lo que exige mirar el modelo completo",
} as const;

const props = defineProps<{
  reporte: Reporte;
  comparacion?: Comparacion;
  obtenerDatos: (archivo: string) => Promise<Uint8Array>;
}>();

const abiertas = ref(new Set(props.reporte.checks.filter((c) => !c.passed).map((c) => c.code)));
const completas = ref(new Set<string>());
const visor = ref<HTMLElement>();
const datos = ref<Uint8Array | null>(null);
const errorVisor = ref("");
const seleccion = ref<string | null>(null);
const reglaVisor = ref<string | null>(null);

const cumplidas = computed(() => props.reporte.checks.filter((c) => c.passed).length);
const grupos = computed(() =>
  Object.entries(CAPAS)
    .map(([capa, titulo]) => ({ titulo, reglas: props.reporte.checks.filter((c) => c.source === capa) }))
    .filter((g) => g.reglas.length),
);

const clave = (code: string, o: Observacion) => `${code}|${o.guid}|${o.requirement}`;
const evolucion = computed(() => {
  const mapa = new Map<string, string>();
  for (const [grupo, texto] of [["persistentes", "Persiste"], ["nuevas", "Nueva"]] as const) {
    for (const o of props.comparacion?.[grupo] ?? []) if (o.file === props.reporte.file) mapa.set(clave(o.code, o), texto);
  }
  return mapa;
});

function alternar(conjunto: Set<string>, valor: string) {
  conjunto.has(valor) ? conjunto.delete(valor) : conjunto.add(valor);
}
const estadoDe = (c: Regla) => (!c.passed ? "falla" : c.not_applicable ? "sin-casos" : "pasa");
const ETIQUETA = { falla: "FALLA", "sin-casos": "SIN CASOS", pasa: "PASA" };
const filas = (c: Regla) => (completas.value.has(c.code) ? c.issues : c.issues.slice(0, VISIBLES));
const seVeEn3D = (o: Observacion) => !!o.guid && !SIN_CUERPO.has(o.ifc_class ?? "");

async function abrirVisor() {
  errorVisor.value = "";
  try {
    datos.value ??= await props.obtenerDatos(props.reporte.file);
  } catch (e) {
    errorVisor.value = e instanceof Error ? e.message : String(e);
  }
}
async function verEn3D(regla: string, guid: string) {
  await abrirVisor();
  reglaVisor.value = regla;
  seleccion.value = guid;
  visor.value?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function cerrarVisor() {
  datos.value = null;
  seleccion.value = null;
  reglaVisor.value = null;
}
</script>

<template>
  <article class="reporte" :class="reporte.verdict === 'PASS' ? 'ok' : 'mal'">
    <header>
      <div>
        <h3 class="mono">{{ reporte.file }}</h3>
        <p class="nota">
          Esquema {{ reporte.schema ?? "desconocido" }}
          <template v-if="reporte.authoring"> · exportado con {{ reporte.authoring }}</template>
          <template v-if="reporte.elements"> · {{ reporte.elements }} elementos</template>
        </p>
        <p class="nota huella" :title="reporte.sha256">SHA-256 {{ reporte.sha256.slice(0, 16) }}…</p>
      </div>
      <div class="veredicto">
        <span>{{ reporte.verdict === "PASS" ? "Aprobado" : "Rechazado" }}</span>
        <small>{{ cumplidas }}/{{ reporte.checks.length }} reglas</small>
      </div>
    </header>

    <div ref="visor" class="visor-zona">
      <button v-if="!datos && reporte.elements" type="button" class="boton chico" @click="abrirVisor">Ver el modelo en 3D</button>
      <button v-else-if="datos" type="button" class="boton chico" @click="cerrarVisor">Cerrar el visor</button>
      <p v-if="errorVisor" class="error" role="alert">{{ errorVisor }}</p>
      <VisorIfc v-if="datos" v-model:seleccion="seleccion" v-model:regla="reglaVisor" :reporte="reporte" :datos="datos" />
    </div>

    <section v-for="g in grupos" :key="g.titulo" class="grupo">
      <h4>{{ g.titulo }}</h4>
      <ul>
        <li v-for="c in g.reglas" :key="c.code" :class="estadoDe(c)">
          <component
            :is="c.passed ? 'div' : 'button'"
            class="regla"
            :type="c.passed ? undefined : 'button'"
            :aria-expanded="c.passed ? undefined : abiertas.has(c.code)"
            @click="!c.passed && alternar(abiertas, c.code)"
          >
            <span class="estado">{{ ETIQUETA[estadoDe(c)] }}</span>
            <span class="mono codigo">{{ c.code }}</span>
            <span>{{ c.name }}</span>
            <span v-if="c.source !== 'contenedor'" class="conteo mono">{{ c.applicable - c.failed }}/{{ c.applicable }}</span>
          </component>

          <div v-if="!c.passed && abiertas.has(c.code)" class="detalle">
            <ul class="observaciones">
              <li v-for="(o, i) in filas(c)" :key="i">
                <div class="quien" v-if="o.guid">
                  <strong>{{ o.name || "Sin nombre" }}</strong>
                  <span class="nota">{{ o.ifc_class }} · {{ o.storey ?? "sin nivel" }}</span>
                </div>
                <div class="que">
                  {{ o.message }}
                  <span v-if="evolucion.get(clave(c.code, o))" class="etiqueta">{{ evolucion.get(clave(c.code, o)) }}</span>
                </div>
                <button v-if="seVeEn3D(o)" type="button" class="boton chico" :aria-label="`Ver ${o.name || o.guid} en 3D`" @click="verEn3D(c.code, o.guid!)">
                  Ver en 3D
                </button>
              </li>
            </ul>
            <button v-if="c.issues.length > VISIBLES" type="button" class="enlace" @click="alternar(completas, c.code)">
              {{ completas.has(c.code) ? "Mostrar menos" : `Mostrar las ${c.issues.length} observaciones` }}
            </button>
            <p v-if="c.trace" class="traza">{{ c.trace }}</p>
            <p v-if="c.basis" class="traza">{{ c.basis }}</p>
            <p v-if="c.fix"><strong>Cómo corregir:</strong> {{ c.fix }}</p>
          </div>
        </li>
      </ul>
    </section>
  </article>
</template>

<style scoped>
.reporte { background: var(--papel); border: 1px solid var(--linea); border-left: 6px solid; border-radius: 6px; padding: 1.1rem 1.25rem; min-width: 0; }
.ok { border-left-color: var(--ok); }
.mal { border-left-color: var(--mal); }
header { display: flex; justify-content: space-between; gap: 1rem; align-items: start; margin-bottom: 0.5rem; }
h3 { margin: 0 0 0.25rem; font-size: 1rem; overflow-wrap: anywhere; }
h4 { font-size: 0.86rem; color: var(--tinta-2); margin: 1rem 0 0.3rem; }
.nota { color: var(--tinta-2); font-size: 0.86rem; margin: 0; }
.huella { font-family: var(--mono); font-size: 0.75rem; }
.error { color: var(--mal); font-weight: 600; }
.veredicto { text-align: right; flex: none; }
.veredicto span { display: block; font-weight: 700; padding: 0.2rem 0.7rem; border-radius: 3px; }
.ok .veredicto span { background: var(--ok-fondo); color: var(--ok); }
.mal .veredicto span { background: var(--mal-fondo); color: var(--mal); }
.veredicto small { color: var(--tinta-2); }
.visor-zona { scroll-margin-top: 0.75rem; }

.grupo > ul { list-style: none; margin: 0; padding: 0; }
.regla { width: 100%; display: grid; grid-template-columns: 5.4rem 2.6rem 1fr auto; gap: 0.6rem; align-items: center; padding: 0.45rem 0.4rem; border: 0; border-top: 1px solid var(--linea); background: none; font: inherit; text-align: left; color: inherit; }
button.regla { cursor: pointer; }
button.regla:hover { background: var(--papel-2); }
.estado { font-size: 0.72rem; font-weight: 700; text-align: center; padding: 0.1rem 0; border-radius: 3px; background: var(--papel-2); color: var(--tinta-2); }
.pasa .estado { background: var(--ok-fondo); color: var(--ok); }
.falla .estado { background: var(--mal-fondo); color: var(--mal); }
.codigo, .conteo { color: var(--tinta-2); }
.conteo { font-size: 0.85rem; }

.detalle { padding: 0.2rem 0.4rem 0.9rem 6.4rem; font-size: 0.9rem; }
.detalle p { margin: 0.35rem 0 0; }
.observaciones { list-style: none; margin: 0; padding: 0; border: 1px solid var(--linea); border-radius: 4px; background: var(--papel-claro); }
.observaciones li { display: grid; grid-template-columns: minmax(8rem, 0.8fr) 1.4fr auto; gap: 0.3rem 0.9rem; align-items: center; padding: 0.45rem 0.65rem; }
.observaciones li + li { border-top: 1px solid var(--linea); }
.quien, .que { min-width: 0; overflow-wrap: anywhere; }
.quien strong { display: block; }
.que:first-child { grid-column: 1 / -1; }
.etiqueta { display: inline-block; margin-left: 0.4rem; padding: 0 0.4rem; border-radius: 3px; font-size: 0.75rem; font-weight: 700; background: var(--aviso-fondo); color: var(--aviso); }
.enlace { margin-top: 0.4rem; padding: 0; border: 0; background: none; font: inherit; color: var(--azul-2); text-decoration: underline; cursor: pointer; }
.traza { color: var(--azul-2); }

@media (max-width: 720px) {
  .regla { grid-template-columns: 5rem 2.4rem 1fr auto; gap: 0.45rem; }
  .detalle { padding-left: 0.4rem; }
  .observaciones li { grid-template-columns: 1fr; justify-items: start; }
}
</style>
