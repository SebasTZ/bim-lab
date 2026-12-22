<script setup lang="ts">
// Qué observaciones se cerraron, siguen o aparecieron desde la revisión anterior.
import type { Comparacion } from "../../lib/tipos";

defineProps<{ comparacion: Comparacion }>();
const CAMBIOS: Record<string, string> = {
  SUBSANADO: "Subsanado",
  REGRESION: "Regresión",
  "SIN CAMBIO": "Mismo veredicto",
  NUEVO: "Archivo nuevo",
  "NO ENTREGADO": "No se volvió a entregar",
};
</script>

<template>
  <section class="panel comparacion" aria-label="Comparación con la revisión anterior">
    <h3>Comparación con la revisión anterior</h3>
    <p class="nota">Contra la auditoría del {{ comparacion.previo_generado.replace("T", " a las ") }}</p>
    <p v-if="!comparacion.mismo_ids" class="aviso">
      La revisión anterior se auditó con otro IDS (<code>{{ comparacion.previo_ids }}</code>): parte de las diferencias viene de las reglas, no del modelo.
    </p>
    <dl>
      <div class="cerradas"><dt>Cerradas</dt><dd>{{ comparacion.cerradas.length }}</dd></div>
      <div class="persistentes"><dt>Persistentes</dt><dd>{{ comparacion.persistentes.length }}</dd></div>
      <div class="nuevas"><dt>Nuevas</dt><dd>{{ comparacion.nuevas.length }}</dd></div>
    </dl>
    <ul class="archivos">
      <li v-for="a in comparacion.por_archivo" :key="a.file">
        <strong>{{ CAMBIOS[a.cambio] ?? a.cambio }}</strong> · <span class="mono">{{ a.file }}</span>
        <template v-if="a.file_previo && a.file_previo !== a.file"> (antes <span class="mono">{{ a.file_previo }}</span>)</template>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.comparacion { border-left: 5px solid var(--azul); }
h3 { margin: 0 0 0.2rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); }
.aviso { margin: 0.5rem 0 0; padding: 0.45rem 0.7rem; border-radius: 4px; background: var(--aviso-fondo); color: var(--aviso); font-size: 0.9rem; }
dl { display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; margin: 0.8rem 0; }
dl div { display: flex; flex-direction: column-reverse; }
dt { font-size: 0.85rem; color: var(--tinta-2); }
dd { margin: 0; font-size: 1.7rem; font-weight: 700; line-height: 1.1; }
.cerradas dd { color: var(--ok); }
.persistentes dd { color: var(--aviso); }
.nuevas dd { color: var(--mal); }
.archivos { margin: 0; padding: 0; list-style: none; font-size: 0.9rem; }
.archivos li { padding: 0.2rem 0; overflow-wrap: anywhere; }
</style>
