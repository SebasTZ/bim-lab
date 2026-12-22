<script setup lang="ts">
// Práctica con un modelo que nadie preparó para estas reglas: auditar, corregir, volver a auditar y comparar.
import { computed, ref } from "vue";
import { usarMotor, type InfoMotor } from "../../lib/motorCliente";
import { descargar } from "../../lib/navegador";
import type { Lote } from "../../lib/tipos";
import ComparacionRevision from "./ComparacionRevision.vue";
import DescargarInformes from "./DescargarInformes.vue";
import ReporteModelo from "./ReporteModelo.vue";

const props = defineProps<{ info: InfoMotor }>();
const { auditar, pedir } = usarMotor();
const modelo = props.info.modelos[0];
const ORIGINAL = modelo.archivo.split("/").pop()!;
const CODIGO = "LAB01";

const ocupado = ref("");
const error = ref("");
const primera = ref<Lote | null>(null);
const segunda = ref<Lote | null>(null);
const nombre = ref("LAB01-BSI-ZZ-ZZ-M3-A-0001.ifc");
const corregirCodigo = ref(true);
const muros = ref<"numerar_muros" | "mismo_codigo" | "">("numerar_muros");
const aplicado = ref<"numerar_muros" | "mismo_codigo" | "">("");

let original = new Uint8Array();
let corregido = new Uint8Array();
const datosOriginal = async () => original;
const datosCorregido = async () => corregido;

const aprobado = computed(() => segunda.value?.reports[0].verdict === "PASS");
const pendientes = computed(() => segunda.value?.reports[0].checks.filter((c) => !c.passed).map((c) => c.code) ?? []);

async function hacer(texto: string, tarea: () => Promise<void>) {
  ocupado.value = texto;
  error.value = "";
  try {
    await tarea();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    ocupado.value = "";
  }
}

const empezar = () =>
  hacer("Descargando y auditando…", async () => {
    const r = await fetch(`/motor/${modelo.archivo}`);
    if (!r.ok) throw new Error(`No se pudo descargar el modelo (HTTP ${r.status})`);
    original = new Uint8Array(await r.arrayBuffer());
    primera.value = await auditar({ archivos: [{ nombre: ORIGINAL, datos: original }] });
  });

const corregir = () =>
  hacer("Corrigiendo y auditando…", async () => {
    const correcciones = [corregirCodigo.value && "codigo_proyecto", muros.value].filter(Boolean);
    segunda.value = null;
    corregido = await pedir("corregir", { archivo: { nombre: ORIGINAL, datos: original }, correcciones, codigo: CODIGO });
    segunda.value = await auditar({ archivos: [{ nombre: nombre.value.trim() || ORIGINAL, datos: corregido }], previo: primera.value! });
    aplicado.value = muros.value;
  });
</script>

<template>
  <section class="caso" aria-label="Caso guiado con un modelo de Revit">
    <div class="panel">
      <h3>1. Audita un modelo que no hiciste tú</h3>
      <p>
        Es un dúplex de dos pisos exportado con {{ modelo.software }}. Nadie lo preparó para las reglas de {{ CODIGO }}, igual que un modelo que
        te entrega un tercero.
      </p>
      <p class="nota">
        Modelo: {{ modelo.atribucion }}, licencia {{ modelo.licencia }}. <a :href="modelo.pagina" rel="noopener noreferrer">Ver la fuente</a>
      </p>
      <button v-if="!primera" type="button" class="boton primario" :disabled="!!ocupado" @click="empezar">
        {{ ocupado || "Descargar y auditar (2.4 MB)" }}
      </button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <template v-if="primera">
      <ReporteModelo :reporte="primera.reports[0]" :obtener-datos="datosOriginal" />

      <form class="panel" @submit.prevent="corregir">
        <h3>2. Decide qué corregir</h3>
        <p class="nota">
          En tu trabajo esto se corrige en Revit y se vuelve a exportar. Aquí IfcOpenShell lo aplica sobre una copia del IFC.
        </p>
        <label class="campo">
          <span>Nombre del archivo</span>
          <input v-model="nombre" class="mono" spellcheck="false" />
        </label>
        <label class="marca"><input v-model="corregirCodigo" type="checkbox" /> Escribir {{ CODIGO }} como nombre del proyecto</label>
        <fieldset>
          <legend>Los 57 muros</legend>
          <label class="marca"><input v-model="muros" type="radio" value="numerar_muros" /> Numerarlos por nivel, de MUR-001 a MUR-057</label>
          <label class="marca"><input v-model="muros" type="radio" value="mismo_codigo" /> El atajo: ponerles MUR-001 a todos</label>
          <label class="marca"><input v-model="muros" type="radio" value="" /> Dejarlos como están</label>
        </fieldset>
        <button type="submit" class="boton primario" :disabled="!!ocupado">{{ ocupado || "Corregir y volver a auditar" }}</button>
      </form>
    </template>

    <template v-if="segunda">
      <div class="panel resultado" :class="aprobado ? 'ok' : 'mal'" role="status">
        <h3>3. {{ aprobado ? "Aprobado: ya puedes promoverlo a Compartido" : `Todavía se rechaza por ${pendientes.join(", ")}` }}</h3>
        <p v-if="aprobado">
          Cerraste las {{ segunda.comparison?.cerradas.length }} observaciones. Descarga el informe: es la evidencia de que el entregable se revisó.
        </p>
        <p v-else-if="aplicado === 'mismo_codigo'">
          R03 pasa, porque <code>MUR-001</code> cumple el patrón en cada muro. IDS revisa los elementos uno por uno y no puede ver que los 57 dicen lo
          mismo. Lo detecta R07, una regla de la capa 3 que mira el modelo completo. Prueba numerándolos.
        </p>
        <p v-else>Revisa qué falta en el informe, cambia tus correcciones arriba y vuelve a auditar.</p>
        <div class="acciones">
          <DescargarInformes :lote="segunda" :obtener-datos="datosCorregido" />
          <button type="button" class="boton chico" @click="descargar(segunda.reports[0].file, corregido, 'application/x-step')">IFC corregido</button>
        </div>
      </div>
      <ComparacionRevision v-if="segunda.comparison" :comparacion="segunda.comparison" />
      <ReporteModelo :key="segunda.generated_at" :reporte="segunda.reports[0]" :comparacion="segunda.comparison" :obtener-datos="datosCorregido" />
    </template>
  </section>
</template>

<style scoped>
.caso { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
h3 { margin: 0 0 0.4rem; font-size: 1.1rem; }
p { margin: 0 0 0.6rem; max-width: 74ch; }
.nota { font-size: 0.88rem; color: var(--tinta-2); }
.error { color: var(--mal); font-weight: 600; }
form { display: grid; gap: 0.75rem; justify-items: start; }
form p { margin: 0; }
.campo { display: grid; gap: 0.25rem; width: min(100%, 26rem); font-size: 0.9rem; font-weight: 600; color: var(--azul); }
.campo input { font: inherit; font-family: var(--mono); font-weight: 400; padding: 0.4rem 0.5rem; border: 1px solid var(--linea); border-radius: 4px; background: white; color: var(--tinta); }
fieldset { margin: 0; padding: 0.5rem 0.9rem 0.7rem; border: 1px solid var(--linea); border-radius: 4px; display: grid; gap: 0.35rem; }
legend { padding: 0 0.3rem; font-size: 0.9rem; font-weight: 600; color: var(--azul); }
.marca { display: flex; align-items: baseline; gap: 0.45rem; cursor: pointer; }
.marca input { accent-color: var(--azul); }
.resultado { border-left: 5px solid; }
.resultado.ok { border-left-color: var(--ok); }
.resultado.mal { border-left-color: var(--mal); }
.acciones { display: flex; flex-wrap: wrap; align-items: start; gap: 0.45rem; }
</style>
