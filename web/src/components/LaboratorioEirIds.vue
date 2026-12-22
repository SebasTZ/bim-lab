<script setup lang="ts">
// Matriz PIR → EIR → reglas. Parte de las matrices del repositorio y usa el mismo generador que la CLI.
import { computed, onMounted, ref, watch } from "vue";
import { CAPA_INFO, capaDe, CONFIG, MATRICES, type Capa, type CodigoProyecto, type Exigencia, type Matriz, type Necesidad, type Requisito } from "../data/proyectos";
import { plano, usarMotor } from "../lib/motorCliente";
import { CLAVES, descargar, guardar, leer } from "../lib/navegador";
import { aToml } from "../lib/toml";
import type { Lote } from "../lib/tipos";
import EncenderMotor from "./motor/EncenderMotor.vue";
import ReporteModelo from "./motor/ReporteModelo.vue";

interface IdsGenerado {
  xml: string;
  salida: string;
  reglas: number;
  necesidades: number;
  por_capa: Record<Capa, number>;
}

const { estado, info, pedir, auditar } = usarMotor();

const matriz = ref<Matriz>(plano(MATRICES.CSTM));
const base = ref<CodigoProyecto | null>("CSTM");
const compilado = ref<IdsGenerado | null>(null);
const prueba = ref<Lote | null>(null);
const ocupado = ref("");
const error = ref("");
const aviso = ref("");
const pir51 = ref<Necesidad[]>([]);
const carga = ref(0); // Cambia al cargar otra matriz, para que las fichas abiertas de la anterior se cierren

const toml = computed(() => aToml(plano(matriz.value) as any, "Matriz editada en bim-lab (Actividad 5.2)"));
const porCapa = computed(() => {
  const cuenta: Record<Capa, number> = { ids: 0, coherencia: 0, manual: 0 };
  for (const r of matriz.value.requisito) cuenta[capaDe(r)]++;
  return cuenta;
});
const sinRequisito = computed(() => {
  const usadas = new Set(matriz.value.requisito.map((r) => r.responde_a));
  return matriz.value.necesidad.filter((n) => !usadas.has(n.id));
});

onMounted(() => {
  pir51.value = leer<{ necesidades: Necesidad[] }>(CLAVES.pir)?.necesidades ?? [];
  const guardada = leer<{ matriz: Matriz; base: CodigoProyecto | null }>(CLAVES.eir);
  if (guardada?.matriz?.requisito?.length) {
    matriz.value = guardada.matriz;
    base.value = guardada.base;
  }
  // Un cambio en la matriz deja viejo al .ids: se conserva la matriz y se pide compilar otra vez
  watch(matriz, () => {
    compilado.value = null;
    prueba.value = null;
    guardar(CLAVES.eir, { matriz: matriz.value, base: base.value });
  }, { deep: true });
});

function cargar(cual: CodigoProyecto) {
  base.value = cual;
  matriz.value = plano(MATRICES[cual]);
  carga.value++;
  aviso.value = error.value = "";
}

function siguienteId(prefijo: string, usados: string[]) {
  const mayor = Math.max(0, ...usados.map((id) => Number(/\d+$/.exec(id)?.[0] ?? 0)));
  return `${prefijo}${String(mayor + 1).padStart(2, "0")}`;
}

function requisitoVacio(necesidad: string): Requisito {
  return {
    id: siguienteId("R", matriz.value.requisito.map((r) => r.id)),
    nombre: "Requisito nuevo",
    responde_a: necesidad,
    clase: matriz.value.meta.clase,
    fuente: "Por definir: documento y cláusula",
    capa: "manual",
    descripcion: "Describe qué debe cumplir la entrega.",
  };
}

const agregarRequisito = () => matriz.value.requisito.push(requisitoVacio(matriz.value.necesidad[0].id));
const quitarRequisito = (i: number) => matriz.value.requisito.splice(i, 1);

function usarPirDe51() {
  matriz.value.necesidad = plano(pir51.value);
  const ids = new Set(pir51.value.map((n) => n.id));
  matriz.value.requisito = matriz.value.requisito.filter((r) => ids.has(r.responde_a));
  for (const n of sinRequisito.value) matriz.value.requisito.push({ ...requisitoVacio(n.id), nombre: `Requisito para ${n.id}` });
  aviso.value = `Se cargaron ${pir51.value.length} necesidades de 5.1. Las que no tenían requisito entraron como revisión manual.`;
}

// Los formularios editan texto; la matriz guarda listas
const textoClases = (r: Requisito) => [r.aplica_a ?? []].flat().join(", ");
function ponerClases(r: Requisito, texto: string) {
  const lista = texto.split(/[\s,]+/).filter(Boolean).map((c) => c.toUpperCase());
  r.aplica_a = lista.length > 1 ? lista : (lista[0] ?? "");
}

function cambiarCapa(r: Requisito, capa: Capa) {
  r.capa = capa === "ids" ? undefined : capa;
  if (capa === "ids") r.exige ??= [{ tipo: "atributo", nombre: "Name" }];
  else delete r.exige;
  if (capa === "coherencia") Object.assign(r, { control: r.control ?? "valor_unico", atributo: r.atributo ?? "Name" });
  else for (const campo of ["control", "atributo", "minimo", "area", "ambiente"] as const) delete r[campo];
  if (capa === "manual") delete r.aplica_a;
  else r.aplica_a ??= "IFCSPACE";
}

function cambiarControl(r: Requisito, control: NonNullable<Requisito["control"]>) {
  r.control = control;
  if (control === "medida_minima") Object.assign(r, { atributo: "OverallWidth", minimo: r.minimo ?? 1 });
  if (control === "programa") Object.assign(r, { atributo: "LongName", area: "Qto_SpaceBaseQuantities.NetFloorArea", ambiente: r.ambiente ?? [{ nombre: "Consultorio", cantidad: 1, area_min: 12 }] });
}

const CONDICIONES = { nada: "Que tenga algún valor", valor: "Valor exacto", valores: "Uno de la lista", patron: "Patrón", minimo: "Valor mínimo" } as const;
type Condicion = keyof typeof CONDICIONES;
const condicionDe = (e: Exigencia): Condicion => (["valor", "valores", "patron", "minimo"] as const).find((c) => e[c] !== undefined) ?? "nada";
const textoCondicion = (e: Exigencia) => {
  const c = condicionDe(e);
  return c === "nada" ? "" : [e[c] ?? ""].flat().join("; ");
};
function ponerCondicion(e: Exigencia, c: Condicion, texto: string) {
  for (const k of ["valor", "valores", "patron", "minimo"] as const) delete e[k];
  if (c === "valores") e.valores = texto.split(";").map((v) => v.trim()).filter(Boolean);
  else if (c === "minimo") e.minimo = Number(texto.replace(",", ".")) || 0;
  else if (c !== "nada") e[c] = texto;
}
function cambiarTipo(e: Exigencia, tipo: Exigencia["tipo"]) {
  for (const k of Object.keys(e)) delete (e as any)[k];
  Object.assign(e, {
    atributo: { tipo, nombre: "Name" },
    propiedad: { tipo, pset: "Pset_WallCommon", nombre: "IsExternal", tipo_dato: "IFCBOOLEAN" },
    pertenece_a: { tipo, entidad: "IFCBUILDINGSTOREY", relacion: "IFCRELCONTAINEDINSPATIALSTRUCTURE" },
  }[tipo]);
}

async function hacer(texto: string, tarea: () => Promise<void>) {
  ocupado.value = texto;
  error.value = aviso.value = "";
  try {
    await tarea();
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    ocupado.value = "";
  }
}

const compilar = () =>
  hacer("Compilando…", async () => {
    compilado.value = await pedir<IdsGenerado>("generar_ids", { toml: toml.value });
    guardar(CLAVES.eir, { matriz: matriz.value, base: base.value, ids: { nombre: compilado.value.salida.split("/").pop(), texto: compilado.value.xml } });
    aviso.value = "Listo: el .ids cumple el esquema oficial IDS 1.0 y quedó guardado en este navegador para 5.5, 5.6 y 5.7.";
  });

const muestras = computed(() => info.value?.proyectos.find((p) => p.config === (base.value ? CONFIG[base.value] : CONFIG.CSTM))?.muestras ?? []);
const probar = () => hacer("Auditando…", async () => void (prueba.value = await auditar({ muestras: muestras.value, matriz: toml.value })));
const obtenerDatos = (archivo: string) => pedir<Uint8Array>("leer", { ruta: muestras.value.find((m) => m.endsWith(archivo)) });

function importarFormato(e: Event) {
  const entrada = e.target as HTMLInputElement;
  const f = entrada.files?.[0];
  entrada.value = "";
  if (!f) return;
  hacer("Leyendo el Excel…", async () => {
    const { datos } = await pedir<{ datos: Matriz }>("importar_mef", { formato: "matriz", archivo: { nombre: f.name, datos: await f.arrayBuffer() } });
    base.value = null;
    matriz.value = { meta: datos.meta, necesidad: datos.necesidad, requisito: datos.requisito };
    carga.value++;
    aviso.value = `Se importaron ${datos.requisito.length} requisitos de ${f.name}, todos como revisión manual. Cambia a IDS o a coherencia los que el modelo pueda responder.`;
  });
}
</script>

<template>
  <section class="lab" aria-label="De PIR a EIR y a un IDS verificable">
    <div class="panel">
      <h2>De la necesidad a una regla que se puede verificar</h2>
      <p class="nota">
        Cada requisito responde a una PIR y declara quién lo verifica: el <code>.ids</code>, una regla que mira el modelo completo o una persona.
        Es la misma matriz que usa la línea de comandos.
      </p>
      <div class="fila">
        <button type="button" class="boton chico" :class="{ primario: base === 'CSTM' }" @click="cargar('CSTM')">Centro de Salud (CSTM)</button>
        <button type="button" class="boton chico" :class="{ primario: base === 'LAB01' }" @click="cargar('LAB01')">Ejemplo LAB01</button>
        <button v-if="pir51.length" type="button" class="boton chico" @click="usarPirDe51">Usar mis PIR de 5.1</button>
        <label v-if="estado === 'listo'" class="boton chico">
          <input type="file" accept=".xlsx" class="archivo" @change="importarFormato" />Importar formato oficial PIR o EIR (.xlsx)
        </label>
      </div>
      <p v-if="estado === 'listo'" class="nota">
        Acepta los formatos N° 03 y N° 04 del Plan BIM Perú, que se descargan de
        <a href="https://mef.gob.pe/planbimperu/recursosbim.html" rel="noopener noreferrer">la web del MEF</a>. El archivo no sale de tu equipo.
      </p>
    </div>

    <EncenderMotor boton="Encender el compilador">
      Enciéndelo para generar el <code>.ids</code>, comprobarlo contra el esquema oficial, probarlo con modelos o importar los formatos del MEF.
    </EncenderMotor>

    <p v-if="aviso" class="aviso-ok" role="status">{{ aviso }}</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <div class="panel">
      <div class="cab">
        <div>
          <h3>1. Requisitos de {{ matriz.meta.proyecto }}</h3>
          <p class="nota">{{ porCapa.ids }} en el .ids · {{ porCapa.coherencia }} de coherencia · {{ porCapa.manual }} de revisión manual</p>
        </div>
        <button type="button" class="boton chico" @click="agregarRequisito">Agregar requisito</button>
      </div>
      <p v-if="sinRequisito.length" class="aviso-mal">Sin requisito que las responda: {{ sinRequisito.map((n) => n.id).join(", ") }}</p>

      <details v-for="(r, i) in matriz.requisito" :key="`${carga}-${i}`" class="req">
        <summary>
          <span class="mono id">{{ r.id }}</span>
          <span class="nombre">{{ r.nombre }}</span>
          <span class="capa" :class="capaDe(r)">{{ CAPA_INFO[capaDe(r)].etiqueta }}</span>
          <span class="mono pir">{{ r.responde_a }}</span>
        </summary>
        <div class="campos">
          <label><span>Código</span><input v-model="r.id" class="mono" /></label>
          <label><span>Nombre</span><input v-model="r.nombre" /></label>
          <label class="ancho">
            <span>Responde a</span>
            <select v-model="r.responde_a"><option v-for="n in matriz.necesidad" :key="n.id" :value="n.id">{{ n.id }} · {{ n.pregunta }}</option></select>
          </label>
          <label class="ancho">
            <span>Quién lo verifica</span>
            <select :value="capaDe(r)" @change="cambiarCapa(r, ($event.target as HTMLSelectElement).value as Capa)">
              <option v-for="(c, clave) in CAPA_INFO" :key="clave" :value="clave">{{ c.etiqueta }} · {{ c.quien }}</option>
            </select>
          </label>

          <template v-if="capaDe(r) !== 'manual'">
            <label class="ancho">
              <span>Se aplica a (clases IFC, separadas por comas)</span>
              <input :value="textoClases(r)" class="mono" @change="ponerClases(r, ($event.target as HTMLInputElement).value)" />
            </label>
          </template>

          <template v-if="capaDe(r) === 'ids'">
            <label class="marca ancho">
              <input type="checkbox" :checked="r.min_ocurrencias === 1" @change="r.min_ocurrencias = ($event.target as HTMLInputElement).checked ? 1 : 0" />
              El modelo debe traer al menos uno
            </label>
            <fieldset class="ancho">
              <legend>Cada elemento debe cumplir</legend>
              <div v-for="(e, j) in r.exige" :key="j" class="exige">
                <label>
                  <span>Tipo</span>
                  <select :value="e.tipo" @change="cambiarTipo(e, ($event.target as HTMLSelectElement).value as Exigencia['tipo'])">
                    <option value="atributo">Atributo</option>
                    <option value="propiedad">Propiedad</option>
                    <option value="pertenece_a">Pertenece a</option>
                  </select>
                </label>
                <template v-if="e.tipo === 'pertenece_a'">
                  <label><span>Contenedor</span><input v-model="e.entidad" class="mono" /></label>
                  <label class="doble">
                    <span>Relación</span>
                    <select v-model="e.relacion">
                      <option value="IFCRELCONTAINEDINSPATIALSTRUCTURE">Contenido en (muros, puertas, equipos)</option>
                      <option value="IFCRELAGGREGATES">Parte de (ambientes, niveles)</option>
                    </select>
                  </label>
                </template>
                <template v-else>
                  <label v-if="e.tipo === 'propiedad'"><span>Conjunto</span><input v-model="e.pset" class="mono" /></label>
                  <label><span>Nombre</span><input v-model="e.nombre" class="mono" /></label>
                  <label v-if="e.tipo === 'propiedad'"><span>Tipo de dato</span><input v-model="e.tipo_dato" class="mono" placeholder="IFCLABEL" /></label>
                  <label>
                    <span>Condición</span>
                    <select :value="condicionDe(e)" @change="ponerCondicion(e, ($event.target as HTMLSelectElement).value as Condicion, textoCondicion(e))">
                      <option v-for="(t, c) in CONDICIONES" :key="c" :value="c">{{ t }}</option>
                    </select>
                  </label>
                  <label v-if="condicionDe(e) !== 'nada'">
                    <span>{{ condicionDe(e) === "valores" ? "Valores, separados por ;" : CONDICIONES[condicionDe(e)] }}</span>
                    <input :value="textoCondicion(e)" class="mono" @change="ponerCondicion(e, condicionDe(e), ($event.target as HTMLInputElement).value)" />
                  </label>
                </template>
                <button v-if="r.exige!.length > 1" type="button" class="boton chico" :aria-label="`Quitar exigencia ${j + 1} de ${r.id}`" @click="r.exige!.splice(j, 1)">Quitar</button>
              </div>
              <button type="button" class="boton chico" @click="r.exige!.push({ tipo: 'atributo', nombre: 'Name' })">Agregar exigencia</button>
            </fieldset>
          </template>

          <template v-if="capaDe(r) === 'coherencia'">
            <label>
              <span>Control</span>
              <select :value="r.control" @change="cambiarControl(r, ($event.target as HTMLSelectElement).value as any)">
                <option value="valor_unico">Valor sin repetir</option>
                <option value="medida_minima">Medida mínima en metros</option>
                <option value="programa">Programa arquitectónico</option>
              </select>
            </label>
            <label><span>Atributo</span><input v-model="r.atributo" class="mono" /></label>
            <label v-if="r.control === 'medida_minima'"><span>Mínimo (m)</span><input v-model.number="r.minimo" type="number" step="0.05" min="0" /></label>
            <fieldset v-if="r.control === 'programa'" class="ancho">
              <legend>Ambientes que el modelo debe traer</legend>
              <div v-for="(a, j) in r.ambiente" :key="j" class="ambiente">
                <label><span>Ambiente</span><input v-model="a.nombre" /></label>
                <label><span>Cantidad</span><input v-model.number="a.cantidad" type="number" min="1" placeholder="1" /></label>
                <label><span>Área mínima (m²)</span><input v-model.number="a.area_min" type="number" min="0" step="0.5" /></label>
                <button type="button" class="boton chico" :aria-label="`Quitar ${a.nombre}`" :disabled="r.ambiente!.length === 1" @click="r.ambiente!.splice(j, 1)">Quitar</button>
              </div>
              <button type="button" class="boton chico" @click="r.ambiente!.push({ nombre: 'Ambiente nuevo', cantidad: 1 })">Agregar ambiente</button>
            </fieldset>
          </template>

          <label class="ancho"><span>{{ capaDe(r) === "manual" ? "Criterio de aceptación" : "Descripción" }}</span><input v-model="r.descripcion" /></label>
          <label v-if="capaDe(r) !== 'manual'" class="ancho"><span>Cómo se corrige</span><input v-model="r.instrucciones" /></label>
          <label class="ancho"><span>Fuente ({{ r.clase.toLowerCase() }})</span><input v-model="r.fuente" /></label>
          <button type="button" class="boton chico peligro" :disabled="matriz.requisito.length === 1" @click="quitarRequisito(i)">Eliminar {{ r.id }}</button>
        </div>
      </details>

      <div class="fila compilar">
        <button type="button" class="boton primario" :disabled="estado !== 'listo' || !!ocupado" @click="compilar">{{ ocupado || "Generar el .ids" }}</button>
        <button type="button" class="boton" :disabled="estado !== 'listo' || !!ocupado" @click="probar">Probar esta matriz con modelos</button>
        <span v-if="estado !== 'listo'" class="nota">Enciende el compilador para usar estos botones.</span>
      </div>
    </div>

    <section v-if="prueba" class="prueba">
      <h3>Qué encontró tu matriz en los modelos de ejemplo</h3>
      <ReporteModelo v-for="r in prueba.reports" :key="r.file + prueba.generated_at" :reporte="r" :obtener-datos="obtenerDatos" />
    </section>

    <div class="salidas">
      <section class="panel">
        <div class="cab">
          <h3>2. Matriz (TOML)</h3>
          <button type="button" class="boton chico" @click="descargar(`${matriz.meta.proyecto}-requisitos.toml`, toml, 'text/plain;charset=utf-8')">Descargar .toml</button>
        </div>
        <pre tabindex="0" aria-label="Matriz en TOML"><code>{{ toml }}</code></pre>
      </section>
      <section class="panel">
        <div class="cab">
          <h3>3. Archivo .ids</h3>
          <button type="button" class="boton chico" :disabled="!compilado" @click="descargar(compilado!.salida.split('/').pop()!, compilado!.xml, 'application/xml')">Descargar .ids</button>
        </div>
        <pre v-if="compilado" tabindex="0" aria-label="Archivo IDS generado"><code>{{ compilado.xml }}</code></pre>
        <p v-else class="vacio">Pulsa «Generar el .ids» para verlo. Solo incluye los requisitos marcados como IDS.</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.lab { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.3rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 74ch; }
.fila { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin: 0.8rem 0 0.5rem; }
.compilar { margin-top: 1.1rem; }
.cab { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 0.75rem; }
.aviso-ok, .aviso-mal { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; font-size: 0.9rem; font-weight: 600; }
.aviso-ok { background: var(--ok-fondo); color: var(--ok); }
.aviso-mal { background: var(--aviso-fondo); color: var(--aviso); margin-bottom: 0.75rem; }
.error { margin: 0; padding: 0.65rem 0.85rem; border-radius: 4px; background: var(--mal-fondo); color: var(--mal); font-weight: 600; white-space: pre-wrap; }

.req { border-top: 1px solid var(--linea); }
.req[open] { background: var(--papel-claro); }
summary::before { content: "▸"; color: var(--tinta-2); transition: transform 0.15s; }
.req[open] > summary::before { transform: rotate(90deg); }
summary { display: grid; grid-template-columns: 0.8rem 2.6rem 1fr auto 4rem; gap: 0.6rem; align-items: center; padding: 0.55rem 0.5rem; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary:hover { background: var(--papel-2); }
.id { font-weight: 700; color: var(--azul); }
.nombre { font-weight: 600; min-width: 0; }
.pir { color: var(--tinta-2); font-size: 0.82rem; text-align: right; }
.capa { padding: 0.05rem 0.5rem; border-radius: 3px; font-size: 0.76rem; font-weight: 700; background: var(--papel-2); color: var(--tinta-2); }
.capa.ids { background: var(--azul-suave); color: var(--azul); }
.capa.coherencia { background: var(--ok-fondo); color: var(--ok); }
.capa.manual { background: var(--aviso-fondo); color: var(--aviso); }

.campos { display: grid; grid-template-columns: minmax(7rem, 0.4fr) minmax(0, 1fr); gap: 0.7rem; padding: 0.4rem 0.75rem 1rem; }
.ancho { grid-column: 1 / -1; }
label:not(.marca, .boton) { display: grid; gap: 0.2rem; font-size: 0.8rem; font-weight: 600; color: var(--tinta-2); min-width: 0; align-content: start; }
input:not([type="checkbox"], .archivo), select { font: inherit; font-weight: 400; color: var(--tinta); background: white; border: 1px solid var(--linea); border-radius: 4px; padding: 0.38rem 0.5rem; width: 100%; min-width: 0; height: 2.2rem; }
input.mono { font-family: var(--mono); font-size: 0.86rem; }
.marca { display: flex; align-items: center; gap: 0.45rem; font-size: 0.9rem; cursor: pointer; }
.marca input { accent-color: var(--azul); }
fieldset { margin: 0; padding: 0.5rem 0.8rem 0.8rem; border: 1px solid var(--linea); border-radius: 4px; min-width: 0; }
legend { padding: 0 0.3rem; font-size: 0.85rem; font-weight: 600; color: var(--azul); }
.exige { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: 0.55rem; align-items: end; padding-bottom: 0.7rem; margin-bottom: 0.7rem; border-bottom: 1px solid var(--linea); }
.exige .boton { justify-self: start; }
.doble { grid-column: span 2; }
.ambiente { display: grid; grid-template-columns: minmax(0, 1fr) 6rem 8rem auto; gap: 0.55rem; align-items: end; margin-bottom: 0.55rem; }
.peligro { justify-self: start; grid-column: 1 / -1; border-color: var(--mal); color: var(--mal); }

.prueba { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.salidas { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem; }
pre { margin: 0; padding: 0.85rem; background: var(--papel-2); border: 1px solid var(--linea); border-radius: 4px; overflow: auto; max-height: 24rem; font-size: 0.78rem; line-height: 1.45; }
.vacio { margin: 0; padding: 1.5rem 1rem; border: 1px dashed var(--linea); border-radius: 4px; text-align: center; color: var(--tinta-2); font-size: 0.9rem; }

@media (max-width: 820px) { .salidas { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 600px) {
  summary { grid-template-columns: 0.8rem 2.6rem 1fr auto; }
  .pir { display: none; }
  .campos { grid-template-columns: minmax(0, 1fr); padding-inline: 0.4rem; }
  .ambiente { grid-template-columns: 1fr 1fr; }
  .ambiente label:first-child { grid-column: 1 / -1; }
  .doble { grid-column: auto; }
}
</style>
