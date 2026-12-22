<script setup lang="ts">
// Panel que enciende el motor y muestra su avance. Desaparece cuando está listo.
import { PASOS_MOTOR, usarMotor } from "../../lib/motorCliente";

withDefaults(defineProps<{ titulo?: string; boton?: string }>(), {
  titulo: "Motor de validación",
  boton: "Encender el laboratorio",
});
const { estado, errorMotor, segundos, encender, estadoPaso } = usarMotor();
</script>

<template>
  <div v-if="estado !== 'listo'" class="panel motor">
    <div>
      <h3>{{ titulo }}</h3>
      <p class="nota">
        <slot>
          El validador es código Python (IfcOpenShell + ifctester) y corre <strong>dentro de tu navegador</strong>.
          Tus modelos no se suben a ningún servidor.
        </slot>
      </p>
      <p class="nota">La primera vez descarga unos 30 MB; después queda en la caché de tu navegador.</p>
      <button v-if="estado !== 'cargando'" type="button" class="boton primario" @click="encender">
        {{ estado === "error" ? "Reintentar" : boton }}
      </button>
      <p v-if="estado === 'error'" class="error" role="alert">No se pudo iniciar: {{ errorMotor }}</p>
    </div>
    <ol v-if="estado === 'cargando'" class="pasos" aria-live="polite">
      <li v-for="p in PASOS_MOTOR" :key="p.id" :class="estadoPaso(p.id)">
        <span class="punto" aria-hidden="true"></span>{{ p.texto }}
      </li>
      <li class="tiempo mono" aria-hidden="true">{{ segundos }} s</li>
    </ol>
  </div>
</template>

<style scoped>
.motor { display: grid; grid-template-columns: 1fr auto; gap: 1.5rem; align-items: start; }
h3 { margin: 0 0 0.4rem; font-size: 1.15rem; }
.nota { margin: 0.25rem 0; font-size: 0.92rem; color: var(--tinta-2); max-width: 64ch; }
.boton { margin-top: 0.75rem; }
.error { color: var(--mal); font-weight: 600; }
.pasos { list-style: none; margin: 0; padding: 0; min-width: 15rem; font-size: 0.92rem; }
.pasos li { display: flex; align-items: center; gap: 0.6rem; padding: 0.3rem 0; color: var(--tinta-2); }
.pasos li.activo { color: var(--tinta); font-weight: 600; }
.pasos li.hecho { color: var(--ok); }
.punto { width: 0.8rem; height: 0.8rem; border-radius: 50%; border: 2px solid currentColor; flex: none; }
.hecho .punto { background: currentColor; }
.activo .punto { border-top-color: transparent; animation: girar 0.8s linear infinite; }
.pasos .tiempo { font-size: 0.8rem; padding-left: 1.4rem; }
@keyframes girar { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .activo .punto { animation: none; } }
@media (max-width: 720px) { .motor { grid-template-columns: 1fr; } }
</style>
