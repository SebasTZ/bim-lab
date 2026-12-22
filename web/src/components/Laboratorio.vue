<script setup lang="ts">
import { ref } from "vue";
import { usarMotor } from "../lib/motorCliente";
import AuditoriaLibre from "./motor/AuditoriaLibre.vue";
import CasoDuplex from "./motor/CasoDuplex.vue";
import EncenderMotor from "./motor/EncenderMotor.vue";

const { estado, info } = usarMotor();
const modo = ref<"libre" | "duplex">("libre");
</script>

<template>
  <section class="lab" aria-label="Validador de entregables IFC">
    <EncenderMotor />
    <template v-if="estado === 'listo' && info">
      <div class="modos" role="group" aria-label="Qué quieres auditar">
        <button type="button" class="boton" :class="{ primario: modo === 'libre' }" :aria-pressed="modo === 'libre'" @click="modo = 'libre'">
          Mis modelos y los de ejemplo
        </button>
        <button type="button" class="boton" :class="{ primario: modo === 'duplex' }" :aria-pressed="modo === 'duplex'" @click="modo = 'duplex'">
          Caso guiado: un modelo real de Revit
        </button>
      </div>
      <AuditoriaLibre v-show="modo === 'libre'" :info="info" />
      <CasoDuplex v-show="modo === 'duplex'" :info="info" />
      <p class="versiones mono">IfcOpenShell {{ info.ifcopenshell }} · ifctester {{ info.ifctester }}</p>
    </template>
  </section>
</template>

<style scoped>
.lab { min-width: 0; }
.modos { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1rem; }
.versiones { font-size: 0.75rem; color: var(--tinta-2); margin: 1rem 0 0; }
</style>
