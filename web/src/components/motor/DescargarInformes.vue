<script setup lang="ts">
// Los mismos informes que escribe la CLI con --html, --excel, --bcf y --json.
import { computed, ref } from "vue";
import { plano, usarMotor } from "../../lib/motorCliente";
import { descargar } from "../../lib/navegador";
import type { Lote } from "../../lib/tipos";

const props = defineProps<{ lote: Lote; obtenerDatos: (archivo: string) => Promise<Uint8Array> }>();
const { pedir } = usarMotor();

const FORMATOS = {
  html: { texto: "Informe para imprimir", ext: "html", tipo: "text/html;charset=utf-8" },
  excel: { texto: "Excel", ext: "xlsx", tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  bcf: { texto: "BCF", ext: "bcfzip", tipo: "application/octet-stream" },
  json: { texto: "JSON", ext: "json", tipo: "application/json" },
} as const;
type Formato = keyof typeof FORMATOS;

const enCurso = ref<Formato | null>(null);
const error = ref("");
const hayObservaciones = computed(() => props.lote.reports.some((r) => r.verdict !== "PASS"));
const formatos = computed(() => (Object.keys(FORMATOS) as Formato[]).filter((f) => f !== "bcf" || hayObservaciones.value));

/** Imagen y cámara de cada incidencia. Si el equipo no permite 3D, el BCF sale sin ellas y sigue siendo válido. */
async function vistas() {
  const todas = {};
  try {
    const { capturarObservaciones } = await import("../../lib/visor/capturas");
    for (const r of props.lote.reports) {
      if (r.verdict !== "PASS" && r.elements) Object.assign(todas, await capturarObservaciones(r, await props.obtenerDatos(r.file)));
    }
  } catch (e) {
    console.warn("BCF sin vistas 3D:", e);
  }
  return todas;
}

async function bajar(formato: Formato) {
  enCurso.value = formato;
  error.value = "";
  const { ext, tipo } = FORMATOS[formato];
  const nombre = `auditoria-${props.lote.project || "modelo"}-${props.lote.generated_at.slice(0, 16).replace(/[:T]/g, "-")}.${ext}`;
  try {
    const lote = plano(props.lote);
    const contenido = formato === "json"
      ? JSON.stringify(lote, null, 2)
      : await pedir<string | Uint8Array>("informe", { formato, lote, vistas: formato === "bcf" ? await vistas() : undefined });
    descargar(nombre, contenido as BlobPart, tipo);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    enCurso.value = null;
  }
}
</script>

<template>
  <div class="descargas">
    <div role="group" aria-label="Descargar informes">
      <button v-for="f in formatos" :key="f" type="button" class="boton chico" :disabled="!!enCurso" @click="bajar(f)">
        {{ enCurso === f ? "Preparando…" : FORMATOS[f].texto }}
      </button>
    </div>
    <p v-if="hayObservaciones" class="nota">El BCF abre cada observación en Archicad o Solibri, y en Revit o Navisworks con un complemento. El JSON sirve para comparar con la próxima revisión.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.descargas > div { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.nota { margin: 0.4rem 0 0; font-size: 0.84rem; color: var(--tinta-2); }
.error { margin: 0.4rem 0 0; color: var(--mal); font-weight: 600; }
</style>
