<script setup>
import { onMounted, ref } from "vue";

const props = defineProps({
  entidad: { type: Object, required: true },
  proveedor: { type: Object, required: true },
  actividadId: { type: String, required: true },
});

const CLAVE_LS = "bim-lab:perspectiva:v1";
const lado = ref("entidad"); // entidad | proveedor

onMounted(() => {
  try {
    const guardado = localStorage.getItem(CLAVE_LS);
    if (guardado === "entidad" || guardado === "proveedor") lado.value = guardado;
  } catch {
    // localStorage no disponible
  }
});

function elegir(valor) {
  lado.value = valor;
  try {
    localStorage.setItem(CLAVE_LS, valor);
  } catch {
    // ignorar en modo privado/restringido
  }
}

function alTecla(e) {
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    elegir(lado.value === "entidad" ? "proveedor" : "entidad");
  }
}
</script>

<template>
  <section class="panel perspectiva" aria-labelledby="titulo-perspectiva">
    <div class="cab-persp">
      <div>
        <h2 id="titulo-perspectiva">La misma actividad desde cada lado</h2>
        <p class="nota">Cambia entre entidad pública y proveedor para contrastar responsabilidades y riesgos.</p>
      </div>
      <div class="interruptor" role="tablist" aria-label="Cambiar perspectiva" @keydown="alTecla">
        <button
          id="tab-entidad"
          role="tab"
          type="button"
          :aria-selected="lado === 'entidad'"
          aria-controls="panel-perspectiva"
          :class="{ activo: lado === 'entidad' }"
          @click="elegir('entidad')"
        >
          Entidad (Parte que designa)
        </button>
        <button
          id="tab-proveedor"
          role="tab"
          type="button"
          :aria-selected="lado === 'proveedor'"
          aria-controls="panel-perspectiva"
          :class="{ activo: lado === 'proveedor' }"
          @click="elegir('proveedor')"
        >
          Proveedor (Parte designada)
        </button>
      </div>
    </div>

    <div
      id="panel-perspectiva"
      role="tabpanel"
      :aria-labelledby="lado === 'entidad' ? 'tab-entidad' : 'tab-proveedor'"
      class="cuerpo-persp"
    >
      <template v-for="actual in [lado === 'entidad' ? props.entidad : props.proveedor]" :key="lado">
        <div class="roles">
          <span><strong>ISO 19650-2:</strong> {{ actual.rolIso }}</span>
          <span><strong>Guía Nacional BIM (MEF):</strong> {{ actual.rolMef }}</span>
        </div>
        <p class="objetivo"><strong>Objetivo en esta actividad:</strong> {{ actual.objetivo }}</p>

        <div class="columnas">
          <div>
            <h3>Qué hace</h3>
            <ul>
              <li v-for="(item, i) in actual.acciones" :key="i">{{ item }}</li>
            </ul>
          </div>
          <div>
            <h3>Documentos con los que trabaja</h3>
            <ul>
              <li v-for="(doc, i) in actual.documentos" :key="i">{{ doc }}</li>
            </ul>
          </div>
          <div>
            <h3>Riesgos si se omite o se improvisa</h3>
            <ul>
              <li v-for="(r, i) in actual.riesgos" :key="i">{{ r }}</li>
            </ul>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.perspectiva {
  margin-bottom: 1.5rem;
  border-top: 4px solid var(--azul);
}
.cab-persp {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.9rem 1.25rem;
  margin-bottom: 1.1rem;
  padding-bottom: 0.9rem;
  border-bottom: 1px solid var(--linea);
}
h2 { margin: 0; font-size: 1.2rem; }
.nota { margin: 0.2rem 0 0; font-size: 0.88rem; color: var(--tinta-2); }

.interruptor {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  background: var(--papel-2);
  padding: 0.25rem;
  border: 1px solid var(--linea);
  border-radius: 5px;
}
.interruptor button {
  padding: 0.45rem 0.85rem;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--azul);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}
.interruptor button:hover:not(.activo) { background: rgba(23, 58, 94, 0.08); }
.interruptor button.activo {
  background: var(--azul);
  color: var(--papel);
  border-color: var(--azul);
}

.roles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.4rem;
  padding: 0.55rem 0.8rem;
  background: var(--papel-2);
  border-radius: 4px;
  font-size: 0.88rem;
  margin-bottom: 0.85rem;
}
.objetivo { margin: 0 0 1rem; font-size: 0.96rem; }

.columnas {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}
.columnas h3 {
  font-size: 0.88rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin: 0 0 0.45rem;
  color: var(--azul);
}
.columnas ul {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.9rem;
}
.columnas li { margin-bottom: 0.4rem; }

@media (max-width: 780px) {
  .columnas { grid-template-columns: 1fr; }
}
</style>
