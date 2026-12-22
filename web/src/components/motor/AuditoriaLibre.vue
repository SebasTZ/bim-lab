<script setup lang="ts">
// Auditar archivos propios o los modelos de ejemplo con las reglas de un proyecto o con un .ids propio.
import { computed, ref, watch } from "vue";
import { usarMotor, type InfoMotor, type PeticionAuditoria } from "../../lib/motorCliente";
import { CLAVES, guardar, resumir } from "../../lib/navegador";
import type { Lote } from "../../lib/tipos";
import ComparacionRevision from "./ComparacionRevision.vue";
import DescargarInformes from "./DescargarInformes.vue";
import ReporteModelo from "./ReporteModelo.vue";

const props = defineProps<{ info: InfoMotor }>();
const { auditar, pedir } = usarMotor();
const PROPIO = "__propio__";

const config = ref(props.info.proyectos[0].config);
const proyecto = computed(() => props.info.proyectos.find((p) => p.config === config.value)!);
const idsElegido = ref(proyecto.value.ids);
const idsPropio = ref<File | null>(null);
const revisarNombre = ref(true);
const hito = ref("");

const cola = ref<File[]>([]);
const arrastrando = ref(false);
const auditando = ref(false);
const error = ref("");
const aviso = ref("");
const resultado = ref<Lote | null>(null);
const duracion = ref("");
const previo = ref<Lote | null>(null);

const esDelProyecto = computed(() => idsElegido.value === proyecto.value.ids);
const nombreIds = (ruta: string) => ruta.replace("ids/", "");
const convencion = computed(() => proyecto.value.naming.fields.join(proyecto.value.naming.separator));
const ejemplo = computed(() => proyecto.value.muestras[0]?.split("/").pop());
const aprobados = computed(() => resultado.value?.reports.filter((r) => r.verdict === "PASS").length ?? 0);
const tamano = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

watch(config, () => {
  idsElegido.value = proyecto.value.ids;
  hito.value = "";
});

function agregar(lista: FileList | null | undefined) {
  aviso.value = "";
  for (const f of lista ?? []) {
    if (!f.name.toLowerCase().endsWith(".ifc")) {
      aviso.value = `${f.name} no es un archivo .ifc. Si está comprimido (.ifczip), descomprímelo primero.`;
      continue;
    }
    cola.value = [...cola.value.filter((c) => c.name !== f.name), f];
  }
}
function alSoltar(e: DragEvent) {
  arrastrando.value = false;
  agregar(e.dataTransfer?.files);
}
function elegirIds(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (!f) return;
  idsPropio.value = f;
  idsElegido.value = PROPIO;
}
async function elegirPrevio(e: Event) {
  const entrada = e.target as HTMLInputElement;
  const f = entrada.files?.[0];
  entrada.value = "";
  if (!f) return;
  error.value = "";
  try {
    const datos = JSON.parse(await f.text());
    if (!Array.isArray(datos.reports)) throw new Error();
    previo.value = datos;
  } catch {
    error.value = `${f.name} no es un reporte de este validador. Usa el archivo que descargas con el botón JSON.`;
  }
}

// De dónde sale cada archivo auditado: el visor 3D y el BCF lo vuelven a leer solo si hace falta
const fuentes = new Map<string, () => Promise<Uint8Array>>();
const obtenerDatos = (archivo: string) => fuentes.get(archivo)?.() ?? Promise.reject(new Error("El archivo ya no está disponible. Vuelve a auditarlo."));

async function correr(conMuestras: boolean) {
  auditando.value = true;
  error.value = "";
  const inicio = performance.now();
  try {
    const muestras = conMuestras ? proyecto.value.muestras : [];
    const archivos = conMuestras ? [] : await Promise.all(cola.value.map(async (f) => ({ nombre: f.name, datos: await f.arrayBuffer() })));
    let ids: PeticionAuditoria["ids"];
    if (idsElegido.value === PROPIO && idsPropio.value) ids = { nombre: idsPropio.value.name, datos: await idsPropio.value.arrayBuffer() };
    else if (!esDelProyecto.value) ids = { repo: idsElegido.value };

    const lote = await auditar({
      archivos,
      muestras,
      ids,
      config: config.value,
      revisar_nombre: revisarNombre.value,
      hito: (esDelProyecto.value && hito.value) || undefined,
      previo: previo.value ?? undefined,
    });
    fuentes.clear();
    for (const ruta of muestras) fuentes.set(ruta.split("/").pop()!, () => pedir("leer", { ruta }));
    for (const f of conMuestras ? [] : cola.value) fuentes.set(f.name, async () => new Uint8Array(await f.arrayBuffer()));
    resultado.value = lote;
    duracion.value = ((performance.now() - inicio) / 1000).toFixed(1);
    guardar(CLAVES.auditoria, resumir(lote));
    window.dispatchEvent(new CustomEvent("bim-lab:auditoria-5-6", { detail: lote }));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    auditando.value = false;
  }
}
</script>

<template>
  <div>
    <div class="panel config">
      <div>
        <label>
          <span>Reglas del proyecto</span>
          <select v-model="config">
            <option v-for="p in info.proyectos" :key="p.config" :value="p.config">{{ p.codigo }} · {{ p.nombre }}</option>
          </select>
        </label>
        <p class="nota">Nombre de archivo: <span class="mono">{{ convencion }}</span></p>
        <p v-if="ejemplo" class="nota">Ejemplo válido: <code>{{ ejemplo }}</code></p>
        <label class="marca"><input v-model="revisarNombre" type="checkbox" /> Revisar el nombre del archivo</label>
      </div>
      <div>
        <label>
          <span>Requisitos de contenido (IDS)</span>
          <select v-model="idsElegido">
            <option v-for="i in info.ids" :key="i" :value="i">{{ nombreIds(i) }}{{ i === proyecto.ids ? " (del proyecto)" : "" }}</option>
            <option v-if="idsPropio" :value="PROPIO">{{ idsPropio.name }} (tuyo)</option>
          </select>
        </label>
        <label class="enlace"><input type="file" accept=".ids,.xml" class="archivo" @change="elegirIds" />Usar mi propio .ids</label>
        <p v-if="!esDelProyecto" class="nota aviso">Solo se aplicará este IDS: las reglas de coherencia y el MIDP pertenecen a {{ proyecto.codigo }}.</p>
        <label v-else-if="proyecto.hitos.length">
          <span>Comprobar que la entrega del hito esté completa (opcional)</span>
          <select v-model="hito">
            <option value="">No comprobar</option>
            <option v-for="h in proyecto.hitos" :key="h" :value="h">{{ h }}</option>
          </select>
        </label>
      </div>
    </div>

    <div class="soltar" :class="{ activo: arrastrando }" @dragover.prevent="arrastrando = true" @dragleave="arrastrando = false" @drop.prevent="alSoltar">
      <p><strong>Arrastra aquí tus archivos .ifc</strong> o</p>
      <label class="boton">
        <input type="file" accept=".ifc" multiple class="archivo" @change="agregar(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''" />
        Elegir archivos
      </label>
      <ul v-if="cola.length" class="cola">
        <li v-for="(f, i) in cola" :key="f.name">
          <span class="mono">{{ f.name }}</span><span class="nota">{{ tamano(f.size) }}</span>
          <button type="button" class="quitar" :aria-label="`Quitar ${f.name}`" @click="cola = cola.filter((_, n) => n !== i)">×</button>
        </li>
      </ul>
      <p v-if="aviso" class="nota aviso" role="status">{{ aviso }}</p>
    </div>

    <div class="previo">
      <template v-if="previo">
        <span>Se comparará con la auditoría del <strong>{{ previo.generated_at.replace("T", " a las ") }}</strong>.</span>
        <button type="button" class="boton chico" @click="previo = null">No comparar</button>
      </template>
      <template v-else>
        <span>¿Es una nueva revisión? Compárala con la anterior:</span>
        <label class="boton chico"><input type="file" accept=".json" class="archivo" @change="elegirPrevio" />Elegir reporte JSON</label>
        <button v-if="resultado" type="button" class="boton chico" @click="previo = resultado">Usar el resultado de abajo</button>
      </template>
    </div>

    <div class="acciones">
      <button type="button" class="boton primario" :disabled="!cola.length || auditando" @click="correr(false)">
        {{ auditando ? "Auditando…" : cola.length > 1 ? `Auditar ${cola.length} archivos` : "Auditar archivo" }}
      </button>
      <button type="button" class="boton" :disabled="auditando" @click="correr(true)">Probar con los modelos de ejemplo</button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <section v-if="resultado" class="resultados" aria-live="polite">
      <header>
        <p>
          <strong>{{ aprobados }} de {{ resultado.reports.length }}</strong> aprobado{{ resultado.reports.length === 1 ? "" : "s" }} con
          <code>{{ resultado.ids }}</code> · {{ duracion }} s
        </p>
        <DescargarInformes :lote="resultado" :obtener-datos="obtenerDatos" />
      </header>

      <ComparacionRevision v-if="resultado.comparison" :comparacion="resultado.comparison" />

      <section v-if="resultado.delivery" class="panel entrega">
        <h3>Entrega del hito {{ resultado.delivery.hito }}: {{ resultado.delivery.recibidos.length }} de {{ resultado.delivery.programados }} modelos IFC</h3>
        <ul>
          <li v-for="e in resultado.delivery.faltantes" :key="e.contenedor"><strong class="falta">Falta</strong> <span class="mono">{{ e.contenedor }}</span> · {{ e.titulo }}</li>
          <li v-for="a in resultado.delivery.fuera_del_hito" :key="a"><strong class="extra">No previsto</strong> <span class="mono">{{ a }}</span></li>
        </ul>
        <p v-if="resultado.delivery.revision_manual.length" class="nota">
          Otros {{ resultado.delivery.revision_manual.length }} entregables del hito no son IFC (PDF, Excel): revísalos aparte.
        </p>
      </section>

      <section v-if="resultado.manual_review.length" class="panel manual">
        <h3>Falta la revisión de una persona</h3>
        <p class="nota">Ninguna regla automática cubre estos requisitos. Un modelo aprobado todavía los tiene pendientes.</p>
        <ul>
          <li v-for="m in resultado.manual_review" :key="m.code"><strong class="mono">{{ m.code }}</strong> {{ m.criterion }}</li>
        </ul>
      </section>

      <!-- La clave incluye la fecha: cada auditoría arma tarjetas nuevas y suelta el visor anterior -->
      <ReporteModelo
        v-for="r in resultado.reports"
        :key="r.file + resultado.generated_at"
        :reporte="r"
        :comparacion="resultado.comparison"
        :obtener-datos="obtenerDatos"
      />
    </section>
  </div>
</template>

<style scoped>
.config { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem 2rem; margin-bottom: 1rem; }
.config > div { display: grid; gap: 0.45rem; align-content: start; justify-items: start; min-width: 0; }
.config label:not(.marca, .enlace) { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.9rem; color: var(--azul); width: 100%; }
select { font: inherit; font-weight: 400; padding: 0.4rem; border: 1px solid var(--linea); border-radius: 4px; background: white; color: var(--tinta); width: 100%; }
.marca { display: flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; cursor: pointer; }
.marca input { accent-color: var(--azul); }
.enlace { color: var(--azul-2); text-decoration: underline; cursor: pointer; font-size: 0.9rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); overflow-wrap: anywhere; }
.nota.aviso { color: var(--aviso); font-weight: 600; }
.error { color: var(--mal); font-weight: 600; white-space: pre-wrap; }

.soltar { border: 2px dashed var(--azul-2); border-radius: 6px; padding: 1.5rem; text-align: center; background: rgba(244, 239, 230, 0.85); }
.soltar.activo { background: var(--azul-suave); }
.soltar p { margin: 0 0 0.6rem; }
.cola { list-style: none; padding: 0; margin: 1rem auto 0; max-width: 34rem; text-align: left; }
.cola li { display: flex; gap: 0.75rem; align-items: center; padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--linea); }
.cola .mono { flex: 1; }
.quitar { border: 0; background: none; font-size: 1.2rem; cursor: pointer; color: var(--tinta-2); padding: 0 0.4rem; }

.previo { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 1rem 0; font-size: 0.92rem; }
.acciones { display: flex; gap: 0.75rem; flex-wrap: wrap; }
.resultados { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; margin-top: 1.75rem; }
.resultados > header p { margin: 0 0 0.6rem; }
h3 { margin: 0 0 0.35rem; font-size: 1.05rem; }
.entrega ul, .manual ul { margin: 0.4rem 0; padding-left: 1.1rem; font-size: 0.92rem; }
.entrega li { overflow-wrap: anywhere; }
.falta { color: var(--mal); }
.extra { color: var(--aviso); }
@media (max-width: 720px) { .config { grid-template-columns: 1fr; } }
</style>
