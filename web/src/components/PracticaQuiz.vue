<script setup>
import { computed, h, onMounted, reactive } from "vue";

const props = defineProps({
  actividadId: { type: String, required: true },
  ejercicios: { type: Array, required: true },
});

const CLAVE_LS = "bim-lab:progreso:v1";

/** Texto de un ejercicio: lo que viene entre `comillas invertidas` se muestra como código. */
const Texto = ({ t }) => t.split("`").map((parte, i) => (i % 2 ? h("code", parte) : parte));
Texto.props = ["t"];

const CLASE_META = {
  NORMATIVO: { texto: "Normativo", css: "clase-normativo" },
  DIDACTICO: { texto: "Didáctico", css: "clase-didactico" },
  PROPUESTA: { texto: "Propuesta", css: "clase-propuesta" },
};

const TIPO_META = {
  elegir: "Elegir opción",
  ordenar: "Ordenar secuencia",
  completar: "Completar",
  detectar: "Detectar el error",
};

function estadoInicial() {
  const resp = {};
  for (const ej of props.ejercicios) {
    if (ej.tipo === "ordenar") {
      resp[ej.id] = ej.itemsIniciales.map((x) => x.id);
    } else if (ej.tipo === "completar") {
      const obj = {};
      for (const p of ej.partes) {
        if ("hueco" in p) obj[p.hueco] = "";
      }
      resp[ej.id] = obj;
    } else {
      resp[ej.id] = "";
    }
  }
  return resp;
}

const respuestas = reactive(estadoInicial());
const verificados = reactive({});

function esCorrecto(ej) {
  const r = respuestas[ej.id];
  if (ej.tipo === "elegir") return r === ej.correcta;
  if (ej.tipo === "detectar") {
    const frag = ej.fragmentos.find((f) => f.id === r);
    return Boolean(frag && frag.esError);
  }
  if (ej.tipo === "ordenar") {
    return Array.isArray(r) && r.length === ej.ordenCorrecto.length && r.every((id, idx) => id === ej.ordenCorrecto[idx]);
  }
  if (ej.tipo === "completar") {
    return ej.partes.every((p) => !("hueco" in p) || (r && r[p.hueco] === p.correcta));
  }
  return false;
}

function estaCompleto(ej) {
  const r = respuestas[ej.id];
  if (ej.tipo === "ordenar") return Array.isArray(r) && r.length > 0;
  if (ej.tipo === "completar") {
    return ej.partes.every((p) => !("hueco" in p) || Boolean(r && r[p.hueco]));
  }
  return Boolean(r);
}

function guardarProgreso() {
  try {
    const raw = localStorage.getItem(CLAVE_LS);
    const prev = raw ? JSON.parse(raw) : {};
    const revisados = props.ejercicios.filter((e) => verificados[e.id]);
    const correctas = revisados.filter((e) => esCorrecto(e)).length;
    const siguiente = {
      ...prev,
      practica: {
        ...(prev.practica || {}),
        [props.actividadId]: {
          correctas,
          revisados: revisados.length,
          total: props.ejercicios.length,
          respuestas: JSON.parse(JSON.stringify(respuestas)),
          verificados: JSON.parse(JSON.stringify(verificados)),
          actualizado: new Date().toISOString(),
        },
      },
    };
    localStorage.setItem(CLAVE_LS, JSON.stringify(siguiente));
  } catch {
    // localStorage no disponible
  }
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(CLAVE_LS);
    if (!raw) return;
    const data = JSON.parse(raw);
    const saved = data?.practica?.[props.actividadId];
    if (!saved) return;
    if (saved.respuestas) {
      for (const ej of props.ejercicios) {
        if (saved.respuestas[ej.id] !== undefined) {
          respuestas[ej.id] = saved.respuestas[ej.id];
        }
      }
    }
    if (saved.verificados) {
      for (const ej of props.ejercicios) {
        if (saved.verificados[ej.id]) verificados[ej.id] = true;
      }
    }
  } catch {
    // ignorar datos corruptos o sin acceso
  }
});

function comprobar(ej) {
  verificados[ej.id] = true;
  guardarProgreso();
}

function mover(ejId, idx, delta) {
  const lista = [...respuestas[ejId]];
  const destino = idx + delta;
  if (destino < 0 || destino >= lista.length) return;
  [lista[idx], lista[destino]] = [lista[destino], lista[idx]];
  respuestas[ejId] = lista;
  verificados[ejId] = false;
}

function textoItem(ej, itemId) {
  return ej.itemsIniciales.find((i) => i.id === itemId)?.texto ?? itemId;
}

function reiniciarTodo() {
  const base = estadoInicial();
  for (const ej of props.ejercicios) {
    respuestas[ej.id] = base[ej.id];
    verificados[ej.id] = false;
  }
  guardarProgreso();
}

const totalRevisados = computed(() => props.ejercicios.filter((e) => verificados[e.id]).length);
const totalCorrectas = computed(() => props.ejercicios.filter((e) => verificados[e.id] && esCorrecto(e)).length);
</script>

<template>
  <section class="practica" aria-label="Ejercicios interactivos">
    <header class="panel resumen-quiz">
      <div>
        <h2>Ejercicios de autoverificación</h2>
        <p class="nota">
          Corrección inmediata en tu navegador sin servidor. Tu avance se guarda solo en este equipo (<code>localStorage</code>).
        </p>
      </div>
      <div class="marcador">
        <span class="mono puntaje">
          Aciertos: <strong>{{ totalCorrectas }}/{{ ejercicios.length }}</strong>
          <small>({{ totalRevisados }} comprobados)</small>
        </span>
        <button type="button" class="boton chico" @click="reiniciarTodo">Reiniciar ejercicios</button>
      </div>
    </header>

    <ol class="lista-ejercicios">
      <li
        v-for="(ej, num) in ejercicios"
        :key="ej.id"
        class="panel tarjeta-ej"
        :class="{
          'ej-ok': verificados[ej.id] && esCorrecto(ej),
          'ej-mal': verificados[ej.id] && !esCorrecto(ej),
        }"
      >
        <div class="ej-meta">
          <span class="mono num">Ejercicio {{ num + 1 }}</span>
          <span class="tipo-tag mono">{{ TIPO_META[ej.tipo] }}</span>
          <span class="insignia" :class="CLASE_META[ej.clase].css">{{ CLASE_META[ej.clase].texto }}</span>
        </div>
        <h3>{{ ej.titulo }}</h3>
        <p class="enunciado"><Texto :t="ej.enunciado" /></p>

        <!-- TIPO: ELEGIR -->
        <fieldset v-if="ej.tipo === 'elegir'" class="opciones">
          <legend class="sr-only">Opciones para {{ ej.titulo }}</legend>
          <label
            v-for="op in ej.opciones"
            :key="op.id"
            class="opcion"
            :class="{ elegida: respuestas[ej.id] === op.id }"
          >
            <input
              type="radio"
              :name="ej.id"
              :value="op.id"
              v-model="respuestas[ej.id]"
              @change="verificados[ej.id] = false"
            />
            <span><strong class="mono">{{ op.id.toUpperCase() }}.</strong> <Texto :t="op.texto" /></span>
          </label>
        </fieldset>

        <!-- TIPO: ORDENAR -->
        <div v-else-if="ej.tipo === 'ordenar'" class="ordenar-lista">
          <ol>
            <li v-for="(itemId, idx) in respuestas[ej.id]" :key="itemId" class="orden-item">
              <span class="pos mono">{{ idx + 1 }}</span>
              <span class="orden-texto">{{ textoItem(ej, itemId) }}</span>
              <div class="orden-controles">
                <button
                  type="button"
                  class="boton chico"
                  :disabled="idx === 0"
                  :aria-label="`Subir elemento ${idx + 1}`"
                  @click="mover(ej.id, idx, -1)"
                >
                  ↑
                </button>
                <button
                  type="button"
                  class="boton chico"
                  :disabled="idx === respuestas[ej.id].length - 1"
                  :aria-label="`Bajar elemento ${idx + 1}`"
                  @click="mover(ej.id, idx, 1)"
                >
                  ↓
                </button>
              </div>
            </li>
          </ol>
        </div>

        <!-- TIPO: DETECTAR -->
        <div v-else-if="ej.tipo === 'detectar'" class="detectar-wrap">
          <p class="contexto mono">{{ ej.contexto }}</p>
          <div class="fragmentos" role="radiogroup" :aria-label="ej.titulo">
            <label
              v-for="f in ej.fragmentos"
              :key="f.id"
              class="fragmento"
              :class="{ elegida: respuestas[ej.id] === f.id }"
            >
              <input
                type="radio"
                :name="ej.id"
                :value="f.id"
                v-model="respuestas[ej.id]"
                @change="verificados[ej.id] = false"
              />
              <div>
                <span class="mono frag-etq">{{ f.etiqueta }}</span>
                <p><Texto :t="f.texto" /></p>
              </div>
            </label>
          </div>
        </div>

        <!-- TIPO: COMPLETAR -->
        <div v-else-if="ej.tipo === 'completar'" class="completar-wrap">
          <p class="parrafo-completar">
            <template v-for="(parte, pIdx) in ej.partes" :key="pIdx">
              <span v-if="'texto' in parte">{{ parte.texto }}</span>
              <select
                v-else
                v-model="respuestas[ej.id][parte.hueco]"
                :aria-label="parte.etiqueta"
                class="hueco-select"
                @change="verificados[ej.id] = false"
              >
                <option value="" disabled>— Elegir —</option>
                <option v-for="op in parte.opciones" :key="op" :value="op">{{ op }}</option>
              </select>
            </template>
          </p>
        </div>

        <div class="acciones-ej">
          <button
            type="button"
            class="boton primario chico"
            :disabled="!estaCompleto(ej)"
            @click="comprobar(ej)"
          >
            Comprobar respuesta
          </button>
        </div>

        <div
          v-if="verificados[ej.id]"
          class="feedback"
          :class="esCorrecto(ej) ? 'fb-ok' : 'fb-mal'"
          role="status"
          aria-live="polite"
        >
          <p class="fb-estado">
            <strong>{{ esCorrecto(ej) ? "[CORRECTO] Respuesta acertada" : "[REVISAR] Aún no coincide" }}</strong>
          </p>
          <p class="fb-texto"><Texto :t="ej.explicacion" /></p>
          <p v-if="ej.fuente" class="fb-fuente"><strong>Referencia:</strong> {{ ej.fuente }}</p>
        </div>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.resumen-quiz {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.5rem;
  border-left: 5px solid var(--azul);
}
.resumen-quiz h2 { margin: 0 0 0.2rem; font-size: 1.2rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); }
.marcador { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.puntaje { font-size: 0.92rem; color: var(--azul); }
.puntaje small { color: var(--tinta-2); font-weight: 400; margin-left: 0.3rem; }

.lista-ejercicios { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.25rem; }
.tarjeta-ej { border-left: 5px solid var(--linea); min-width: 0; overflow-wrap: anywhere; }
.tarjeta-ej.ej-ok { border-left-color: var(--ok); }
.tarjeta-ej.ej-mal { border-left-color: var(--mal); }

.ej-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
.num { font-weight: 700; font-size: 0.82rem; color: var(--azul); }
.tipo-tag {
  font-size: 0.74rem;
  color: var(--tinta-2);
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--linea);
  border-radius: 3px;
  background: var(--papel-2);
}
h3 { margin: 0 0 0.4rem; font-size: 1.08rem; }
.enunciado { margin: 0 0 0.9rem; max-width: 74ch; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
}

.opciones { border: 0; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.opcion, .fragmento {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--linea);
  border-radius: 5px;
  background: var(--papel-claro);
  cursor: pointer;
}
.opcion:hover, .fragmento:hover { background: var(--papel-2); }
.opcion.elegida, .fragmento.elegida {
  border-color: var(--azul);
  background: var(--azul-suave);
}
.opcion input, .fragmento input { margin-top: 0.25rem; flex: none; accent-color: var(--azul); }

.ordenar-lista ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.orden-item {
  display: grid;
  grid-template-columns: 2rem 1fr auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--linea);
  border-radius: 5px;
  background: var(--papel-claro);
}
.pos {
  width: 1.75rem;
  height: 1.75rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: var(--azul);
  color: var(--papel);
  font-weight: 700;
  font-size: 0.82rem;
}
.orden-controles { display: flex; gap: 0.3rem; }

.contexto {
  margin: 0 0 0.65rem;
  padding: 0.45rem 0.7rem;
  background: var(--papel-2);
  border-radius: 4px;
  font-size: 0.8rem;
  color: var(--tinta-2);
}
.fragmentos { display: grid; gap: 0.55rem; }
.frag-etq { display: inline-block; font-size: 0.76rem; font-weight: 700; color: var(--azul); margin-bottom: 0.15rem; }
.fragmento p { margin: 0; font-size: 0.92rem; }

.parrafo-completar {
  line-height: 2;
  padding: 0.85rem 1rem;
  background: var(--papel-claro);
  border: 1px solid var(--linea);
  border-radius: 5px;
  margin: 0;
  overflow-wrap: anywhere;
}
.hueco-select {
  font: inherit;
  font-weight: 600;
  color: var(--azul);
  background: white;
  border: 1px solid var(--azul-2);
  border-radius: 4px;
  padding: 0.2rem 0.45rem;
  max-width: 100%;
  min-width: 0;
  text-overflow: ellipsis;
}

.acciones-ej { margin-top: 0.95rem; }

.feedback {
  margin-top: 0.95rem;
  padding: 0.8rem 1rem;
  border-radius: 5px;
  border: 1px solid transparent;
  font-size: 0.91rem;
}
.fb-ok { background: var(--ok-fondo); border-color: #a9d1b9; color: var(--tinta); }
.fb-mal { background: var(--mal-fondo); border-color: #dfafa5; color: var(--tinta); }
.fb-estado { margin: 0 0 0.35rem; }
.fb-ok .fb-estado { color: var(--ok); }
.fb-mal .fb-estado { color: var(--mal); }
.fb-texto { margin: 0; }
.fb-fuente { margin: 0.4rem 0 0; font-size: 0.82rem; color: var(--tinta-2); }

@media (max-width: 560px) {
  .orden-item { grid-template-columns: 1.8rem 1fr; }
  .orden-controles { grid-column: 1 / -1; justify-content: flex-end; }
  .hueco-select { display: inline-block; width: 100%; margin: 0.25rem 0; }
}
</style>
