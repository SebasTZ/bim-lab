<script setup lang="ts">
// Modelo 3D con los elementos observados en rojo. La lista de observaciones del informe
// muestra lo mismo en texto: el visor es una ayuda, no la única forma de encontrarlos.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import type { Reporte } from "../../lib/tipos";
import { Escena } from "../../lib/visor/escena";
import { cargarGeometria } from "../../lib/visor/geometria";
import type { ElementoVisor, Geometria } from "../../lib/visor/tipos";

const props = defineProps<{ reporte: Reporte; datos: Uint8Array }>();
const seleccion = defineModel<string | null>("seleccion", { required: true });
const regla = defineModel<string | null>("regla", { required: true });

const lienzo = ref<HTMLCanvasElement>();
const estado = ref<"cargando" | "listo" | "error">("cargando");
const error = ref("");
const geometria = shallowRef<Geometria>();
const nivel = ref<string | null>(null);
const soloObservados = ref(false);
const ambientes = ref(false);
const transparente = ref(true);

let escena: Escena | null = null;
let observador: ResizeObserver | null = null;

const reglasConElementos = computed(() => props.reporte.checks.filter((c) => c.issues.some((i) => i.guid)));
const porGuid = computed(() => new Map(geometria.value?.elementos.map((e) => [e.guid, e])));
const observados = computed(() => {
  const guids = new Set<string>();
  for (const c of reglasConElementos.value) {
    if (regla.value && c.code !== regla.value) continue;
    for (const i of c.issues) if (i.guid && porGuid.value.has(i.guid)) guids.add(i.guid);
  }
  return guids;
});
const elegido = computed<ElementoVisor | undefined>(() => (seleccion.value ? porGuid.value.get(seleccion.value) : undefined));
const observacionesDelElegido = computed(() =>
  props.reporte.checks.flatMap((c) => c.issues.filter((i) => i.guid === seleccion.value).map((i) => ({ code: c.code, message: i.message }))),
);

const filtros = () => ({
  nivel: nivel.value,
  soloObservados: soloObservados.value,
  ambientes: ambientes.value,
  transparente: transparente.value,
});
const pintar = () => escena?.pintar(observados.value, seleccion.value, filtros());

onMounted(async () => {
  try {
    geometria.value = await cargarGeometria(props.reporte.sha256, props.datos);
    if (!lienzo.value) return; // Se cerró mientras cargaba
    if (!geometria.value.elementos.length) throw new Error("el archivo no trae geometría");
    escena = new Escena(lienzo.value, geometria.value);
    observador = new ResizeObserver(([{ contentRect: r }]) => r.width && escena?.ajustar(r.width, r.height));
    observador.observe(lienzo.value);
    escena.ajustar(lienzo.value.clientWidth, lienzo.value.clientHeight);
    estado.value = "listo";
    pintar();
    escena.enfocar(seleccion.value ? [seleccion.value] : undefined);
  } catch (e) {
    estado.value = "error";
    error.value = e instanceof Error ? e.message : String(e);
  }
});
onBeforeUnmount(() => {
  observador?.disconnect();
  escena?.cerrar();
});

watch([observados, nivel, soloObservados, ambientes, transparente], pintar);
watch(seleccion, (guid) => {
  pintar();
  if (guid && !desdeElLienzo) escena?.enfocar([guid]);
  desdeElLienzo = false;
});
watch([regla, nivel], () => escena?.enfocar());

// Un clic selecciona; un arrastre gira la cámara. Al elegir en el modelo no se mueve la cámara
let desdeElLienzo = false;
let inicio = { x: 0, y: 0 };
const alPresionar = (e: PointerEvent) => (inicio = { x: e.clientX, y: e.clientY });
function alSoltar(e: PointerEvent) {
  if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 5) return;
  const guid = escena?.elementoEn(e.offsetX, e.offsetY)?.guid ?? null;
  if (guid === seleccion.value) return;
  desdeElLienzo = true;
  seleccion.value = guid;
}

const TECLAS: Record<string, () => void> = {
  ArrowLeft: () => escena?.girar(-15),
  ArrowRight: () => escena?.girar(15),
  "+": () => escena?.acercar(0.8),
  "-": () => escena?.acercar(1.25),
};
function alTeclear(e: KeyboardEvent) {
  const accion = TECLAS[e.key];
  if (!accion) return;
  e.preventDefault();
  accion();
}
</script>

<template>
  <section class="visor" :aria-label="`Modelo 3D de ${reporte.file}`">
    <div class="barra">
      <label v-if="reglasConElementos.length">
        <span>Observaciones</span>
        <select v-model="regla">
          <option :value="null">Todas las reglas</option>
          <option v-for="c in reglasConElementos" :key="c.code" :value="c.code">{{ c.code }} · {{ c.name }}</option>
        </select>
      </label>
      <label>
        <span>Nivel</span>
        <select v-model="nivel">
          <option :value="null">Todos</option>
          <option v-for="n in geometria?.niveles" :key="n" :value="n">{{ n }}</option>
        </select>
      </label>
      <label v-if="observados.size" class="marca"><input v-model="soloObservados" type="checkbox" /> Solo observados</label>
      <label v-if="observados.size" class="marca"><input v-model="transparente" type="checkbox" :disabled="soloObservados" /> Ver a través</label>
      <label class="marca"><input v-model="ambientes" type="checkbox" /> Ambientes</label>
      <div class="camara" role="group" aria-label="Cámara">
        <button type="button" class="boton chico" @click="escena?.enfocar()">Ver todo</button>
        <button type="button" class="boton chico" @click="escena?.desdeArriba()">Desde arriba</button>
        <button type="button" class="boton chico" aria-label="Acercar" @click="escena?.acercar(0.8)">+</button>
        <button type="button" class="boton chico" aria-label="Alejar" @click="escena?.acercar(1.25)">−</button>
      </div>
    </div>

    <div class="marco">
      <canvas
        ref="lienzo"
        tabindex="0"
        aria-label="Vista 3D. Flechas izquierda y derecha para girar, más y menos para acercar"
        @pointerdown="alPresionar"
        @pointerup="alSoltar"
        @keydown="alTeclear"
      ></canvas>
      <p v-if="estado === 'cargando'" class="aviso" role="status">Leyendo la geometría del modelo…</p>
      <p v-else-if="estado === 'error'" class="aviso" role="alert">
        No se pudo mostrar en 3D: {{ error }}. La lista de observaciones trae la misma información.
      </p>
    </div>

    <div class="pie-visor">
      <p v-if="!elegido" class="leyenda">
        <span v-if="observados.size"><i class="rojo" aria-hidden="true"></i>{{ observados.size }} elemento{{ observados.size === 1 ? "" : "s" }} con observaciones</span>
        <span v-else>Sin elementos observados en el modelo</span>
        <span class="ayuda">Haz clic en un elemento para ver su ficha</span>
      </p>
      <div v-else class="ficha" role="status">
        <p>
          <i class="azul" aria-hidden="true"></i><strong>{{ elegido.nombre || "Sin nombre" }}</strong>
          · {{ elegido.clase }} · {{ elegido.nivel ?? "sin nivel" }} · <code>{{ elegido.guid }}</code>
        </p>
        <ul v-if="observacionesDelElegido.length">
          <li v-for="(o, i) in observacionesDelElegido" :key="i"><strong class="mono">{{ o.code }}</strong> {{ o.message }}</li>
        </ul>
        <p v-else class="sin">Sin observaciones.</p>
        <button type="button" class="boton chico" @click="seleccion = null">Quitar selección</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.visor { border: 1px solid var(--linea); border-radius: 5px; background: var(--papel-claro); overflow: hidden; margin: 0.75rem 0 1rem; }
.barra { display: flex; flex-wrap: wrap; align-items: end; gap: 0.6rem 0.9rem; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--linea); background: var(--papel); }
.barra label { display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.78rem; font-weight: 600; color: var(--tinta-2); }
.barra .marca { flex-direction: row; align-items: center; gap: 0.35rem; padding: 0.35rem 0; font-size: 0.86rem; color: var(--tinta); cursor: pointer; }
.marca input { accent-color: var(--azul); }
select { font: inherit; font-weight: 400; color: var(--tinta); background: white; border: 1px solid var(--linea); border-radius: 4px; padding: 0.3rem 0.4rem; max-width: 17rem; }
.camara { display: flex; gap: 0.35rem; margin-left: auto; }
.marco { position: relative; height: min(58vh, 480px); }
canvas { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }
canvas:active { cursor: grabbing; }
canvas:focus-visible { outline-offset: -3px; }
.aviso { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; padding: 1.5rem; text-align: center; color: var(--tinta-2); background: var(--papel-claro); }
.pie-visor { padding: 0.55rem 0.75rem; border-top: 1px solid var(--linea); background: var(--papel); font-size: 0.88rem; min-height: 2.6rem; }
.pie-visor p { margin: 0; overflow-wrap: anywhere; }
.leyenda { display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; }
.ayuda, .sin { color: var(--tinta-2); }
i { display: inline-block; width: 0.8rem; height: 0.8rem; border-radius: 2px; margin-right: 0.4rem; vertical-align: -0.08rem; }
.rojo { background: #c7291a; }
.azul { background: #1466b8; }
.ficha ul { margin: 0.3rem 0; padding-left: 1.1rem; }
.ficha .boton { margin-top: 0.35rem; }
@media (max-width: 600px) {
  .camara { margin-left: 0; }
  .marco { height: 46vh; }
  .barra label:not(.marca) { flex: 1 1 100%; min-width: 0; }
  select { width: 100%; max-width: none; }
}
</style>
