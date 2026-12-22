<script setup lang="ts">
// Compuerta de la entidad: qué llegó, qué cumple, quién lo decide y el acta que lo deja por escrito.
import { computed, onMounted, ref, watch } from "vue";
import { usarMotor, type PeticionAuditoria } from "../lib/motorCliente";
import { CLAVES, descargar, guardar, leer } from "../lib/navegador";
import type { Lote, Reporte } from "../lib/tipos";
import EncenderMotor from "./motor/EncenderMotor.vue";
import ReporteModelo from "./motor/ReporteModelo.vue";

/** Lo que 5.8 necesita para calcular sus indicadores. */
interface Revision {
  file: string;
  primera: "PASS" | "FAIL";
  verdict: "PASS" | "FAIL";
  cumplidas: number;
  total: number;
  ids: string;
  estado: "En revisión" | "Publicado" | "Devuelto con observaciones";
  fecha: string | null;
}

const { estado, info, auditar, pedir } = usarMotor();

const config = ref("proyectos/CSTM.toml");
const proyecto = computed(() => info.value?.proyectos.find((p) => p.config === config.value));
const hito = ref("H-03");
const archivos = ref<File[]>([]);
const idsDe52 = ref<{ nombre: string; texto: string } | null>(null);
const usarIdsDe52 = ref(false);
const revisor = ref("Líder BIM de la entidad");

const lote = ref<Lote | null>(null);
const revisiones = ref<Record<string, Revision>>({});
const verificados = ref<Set<string>>(new Set());
const auditando = ref(false);
const error = ref("");
const aviso = ref("");

onMounted(() => {
  idsDe52.value = leer<{ ids?: { nombre: string; texto: string } }>(CLAVES.eir)?.ids ?? null;
  const guardado = leer<{ revisor: string; revisiones: Record<string, Revision> }>(CLAVES.aceptacion);
  if (guardado) {
    revisor.value = guardado.revisor;
    revisiones.value = guardado.revisiones;
  }
});
watch([revisor, revisiones], () => guardar(CLAVES.aceptacion, { revisor: revisor.value, revisiones: revisiones.value }), { deep: true });
watch(config, () => (hito.value = proyecto.value?.hitos.includes("H-03") ? "H-03" : ""));

const manualesListos = computed(() => (lote.value?.manual_review ?? []).every((m) => verificados.value.has(m.code)));
const faltantes = computed(() => lote.value?.delivery?.faltantes ?? []);

function marcar(code: string) {
  const nuevo = new Set(verificados.value);
  nuevo.has(code) ? nuevo.delete(code) : nuevo.add(code);
  verificados.value = nuevo;
}

const fuentes = new Map<string, () => Promise<Uint8Array>>();
const obtenerDatos = (archivo: string) => fuentes.get(archivo)!();

async function recibir(conMuestras: boolean) {
  auditando.value = true;
  error.value = aviso.value = "";
  try {
    const muestras = conMuestras ? proyecto.value!.muestras : [];
    const peticion: PeticionAuditoria = {
      muestras,
      archivos: conMuestras ? [] : await Promise.all(archivos.value.map(async (f) => ({ nombre: f.name, datos: await f.arrayBuffer() }))),
      config: config.value,
      ids: (usarIdsDe52.value && idsDe52.value) || undefined,
      hito: (!usarIdsDe52.value && hito.value) || undefined,
    };
    const recibido = await auditar(peticion);
    fuentes.clear();
    for (const ruta of muestras) fuentes.set(ruta.split("/").pop()!, () => pedir("leer", { ruta }));
    for (const f of conMuestras ? [] : archivos.value) fuentes.set(f.name, async () => new Uint8Array(await f.arrayBuffer()));
    for (const r of recibido.reports) {
      revisiones.value[r.file] = {
        file: r.file,
        primera: revisiones.value[r.file]?.primera ?? r.verdict,
        verdict: r.verdict,
        cumplidas: r.checks.filter((c) => c.passed).length,
        total: r.checks.length,
        ids: recibido.ids,
        estado: "En revisión",
        fecha: null,
      };
    }
    verificados.value = new Set();
    lote.value = recibido;
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    auditando.value = false;
  }
}

const ahora = () => new Date().toLocaleString("es-PE", { dateStyle: "long", timeStyle: "short" });
function decidir(r: Reporte, nuevo: Revision["estado"]) {
  Object.assign(revisiones.value[r.file], { estado: nuevo, fecha: ahora() });
  aviso.value = nuevo === "Publicado"
    ? `${r.file} pasó a Publicado. Ya puedes descargar el acta y archivarlo en 5.8.`
    : `${r.file} volvió a Trabajo en progreso. Descarga el acta: lleva cada observación con su elemento.`;
}

async function descargarActa(r: Reporte) {
  const { estado: decision, fecha } = revisiones.value[r.file];
  const publicado = decision === "Publicado";
  try {
    const html = await pedir<string>("informe", {
      formato: "acta",
      lote: JSON.parse(JSON.stringify(lote.value)),
      archivo: r.file,
      revisor: revisor.value,
      decision: publicado ? "publicado" : "devuelto",
      fecha,
    });
    descargar(`acta-${publicado ? "conformidad" : "observaciones"}-${r.file.replace(/\.ifc$/i, "")}.html`, html, "text/html;charset=utf-8");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}
</script>

<template>
  <section class="lab" aria-label="Compuerta de aceptación de la entidad">
    <div class="panel">
      <h2>De Compartido a Publicado: decide la entidad</h2>
      <p class="nota">
        Aquí eres la <strong>parte que designa</strong>. Un contenedor pasa a Publicado solo si cumple todas las reglas y si alguien verificó lo que
        ninguna regla puede revisar. Si no, vuelve al proveedor con un acta de observaciones.
      </p>
    </div>

    <EncenderMotor titulo="Motor de verificación" boton="Encender la verificación" />

    <div v-if="estado === 'listo'" class="panel">
      <h3>1. Recibe la entrega</h3>
      <div class="campos">
        <label>
          <span>Reglas del proyecto</span>
          <select v-model="config"><option v-for="p in info!.proyectos" :key="p.config" :value="p.config">{{ p.codigo }} · {{ p.nombre }}</option></select>
        </label>
        <label v-if="proyecto?.hitos.length && !usarIdsDe52">
          <span>Hito que se entrega</span>
          <select v-model="hito">
            <option value="">No comprobar el MIDP</option>
            <option v-for="h in proyecto.hitos" :key="h" :value="h">{{ h }}</option>
          </select>
        </label>
        <label>
          <span>Quién revisa</span>
          <input v-model="revisor" />
        </label>
      </div>
      <label v-if="idsDe52" class="marca">
        <input v-model="usarIdsDe52" type="checkbox" /><span>Usar solo mi IDS de 5.2 (<code>{{ idsDe52.nombre }}</code>), sin capa 3 ni MIDP</span>
      </label>
      <div class="fila">
        <button type="button" class="boton primario" :disabled="auditando" @click="recibir(true)">{{ auditando ? "Verificando…" : "Recibir la entrega de ejemplo" }}</button>
        <label class="boton">
          <input type="file" accept=".ifc" multiple class="archivo" @change="archivos = [...(($event.target as HTMLInputElement).files ?? [])]" />
          {{ archivos.length ? `${archivos.length} archivo(s) elegido(s)` : "Elegir archivos .ifc" }}
        </label>
        <button v-if="archivos.length" type="button" class="boton" :disabled="auditando" @click="recibir(false)">Verificar mis archivos</button>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
    </div>

    <template v-if="lote">
      <section v-if="lote.delivery" class="panel" :class="faltantes.length ? 'mal' : 'ok'">
        <h3>2. ¿Llegó todo lo programado para {{ lote.delivery.hito }}?</h3>
        <p>
          <strong>{{ lote.delivery.recibidos.length }} de {{ lote.delivery.programados }}</strong> modelos IFC del MIDP.
          <template v-if="faltantes.length">El hito no se puede cerrar todavía.</template>
        </p>
        <ul>
          <li v-for="e in faltantes" :key="e.contenedor">Falta <span class="mono">{{ e.contenedor }}</span> · {{ e.titulo }} · {{ e.responsable }}</li>
          <li v-for="a in lote.delivery.fuera_del_hito" :key="a">Llegó sin estar programado para este hito: <span class="mono">{{ a }}</span></li>
          <li v-for="e in lote.delivery.revision_manual" :key="e.contenedor">Revísalo aparte ({{ e.formato }}): <span class="mono">{{ e.contenedor }}</span> · {{ e.titulo }}</li>
        </ul>
      </section>

      <fieldset v-if="lote.manual_review.length" class="panel">
        <legend>Verifica lo que ninguna regla puede revisar</legend>
        <label v-for="m in lote.manual_review" :key="m.code" class="marca">
          <input type="checkbox" :checked="verificados.has(m.code)" @change="marcar(m.code)" />
          <span><strong class="mono">{{ m.code }}</strong> {{ m.criterion }}</span>
        </label>
      </fieldset>

      <p v-if="aviso" class="aviso-ok" role="status">{{ aviso }}</p>

      <section v-for="r in lote.reports" :key="r.file + lote.generated_at" class="entrega">
        <ReporteModelo :reporte="r" :obtener-datos="obtenerDatos" />
        <div class="panel decision">
          <p>
            Estado en el EDC: <strong>{{ revisiones[r.file].estado }}</strong>
            <template v-if="revisiones[r.file].fecha"> · {{ revisiones[r.file].fecha }}</template>
          </p>
          <div class="fila">
            <button
              v-if="r.verdict === 'PASS'"
              type="button"
              class="boton primario chico"
              :disabled="!manualesListos || revisiones[r.file].estado === 'Publicado'"
              @click="decidir(r, 'Publicado')"
            >
              Autorizar el paso a Publicado
            </button>
            <button type="button" class="boton chico peligro" :disabled="revisiones[r.file].estado !== 'En revisión'" @click="decidir(r, 'Devuelto con observaciones')">
              Devolver con observaciones
            </button>
            <button type="button" class="boton chico" :disabled="revisiones[r.file].estado === 'En revisión'" @click="descargarActa(r)">Descargar el acta para firmar</button>
          </div>
          <p v-if="r.verdict !== 'PASS'" class="nota">No puede pasar a Publicado: incumple {{ r.checks.filter((c) => !c.passed).length }} reglas.</p>
          <p v-else-if="!manualesListos && revisiones[r.file].estado === 'En revisión'" class="nota">Marca primero los requisitos que verificaste en persona.</p>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.lab, .entrega { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.entrega { gap: 0; }
.decision { border-top: 0; border-radius: 0 0 6px 6px; background: var(--papel-claro); }
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3, legend { margin: 0 0 0.5rem; font-size: 1.05rem; font-weight: 700; color: var(--azul); }
p { margin: 0 0 0.5rem; }
.nota { font-size: 0.88rem; color: var(--tinta-2); max-width: 74ch; margin: 0; }
.panel.ok { border-left: 5px solid var(--ok); }
.panel.mal { border-left: 5px solid var(--mal); }
.panel ul { margin: 0; padding-left: 1.2rem; font-size: 0.92rem; }
.panel li { overflow-wrap: anywhere; }
.campos { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 0.8rem; margin-bottom: 0.8rem; }
.campos label { display: grid; gap: 0.2rem; font-size: 0.85rem; font-weight: 600; color: var(--tinta-2); }
.campos input, select { font: inherit; font-weight: 400; color: var(--tinta); background: white; border: 1px solid var(--linea); border-radius: 4px; padding: 0.4rem 0.5rem; width: 100%; }
.marca { display: flex; align-items: baseline; gap: 0.5rem; padding: 0.2rem 0; cursor: pointer; }
.marca input { accent-color: var(--azul); }
fieldset { margin: 0; }
legend { padding: 0 0.4rem; margin-left: -0.4rem; }
.fila { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.6rem 0; }
.peligro { border-color: var(--mal); color: var(--mal); }
.error { color: var(--mal); font-weight: 600; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; }
</style>
