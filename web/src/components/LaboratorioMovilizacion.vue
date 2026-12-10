<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { NAMING_CSTM } from "../data/edtCstm";
import { PASOS_MOTOR, usarMotor } from "../lib/motorCliente";

const CLAVE_EIR_52 = "bim-lab:eir-ids:5-2:v1";
const CLAVE_MOV_55 = "bim-lab:movilizacion:5-5:v1";

const { estado, info, errorMotor, segundos, encender, pedir, estadoPaso, apagar } = usarMotor();

const perfil = ref("CSTM"); // CSTM | LAB01
const campos = ref({
  proyecto: "CSTM",
  originador: "CONS",
  volumen: "B01",
  nivel: "ZZ",
  tipo: "M3",
  rol: "A",
  numero: "0001",
});
const nombrePrueba = ref("CSTM-CONS-B01-ZZ-M3-A-0001.ifc");
const resultadoNombre = ref(null);
const errorPrueba = ref("");

const probandoPiloto = ref(false);
const resultadoPiloto = ref(null);
const archivoPiloto = ref(null);
const idsDe52 = ref(null);
const usarIdsDe52 = ref(false);

const checklist = ref([
  { id: "c1", etapa: "5.5.1", texto: "Equipo asignado y capacitado en el BEP contractual y la Matriz de Responsabilidades", hecho: true },
  { id: "c2", etapa: "5.5.2", texto: "Accesos, roles y estados (WIP / Compartido / Publicado / Archivado) probados en el EDC", hecho: false },
  { id: "c3", etapa: "5.5.3", texto: "Convención de nombres validada con el motor Python (N01 PASS)", hecho: false },
  { id: "c4", etapa: "5.5.3", texto: "Prueba piloto IFC + IDS ejecutada sin pérdida de propiedades críticas", hecho: false },
]);

onMounted(() => {
  try {
    const raw52 = localStorage.getItem(CLAVE_EIR_52);
    if (raw52) {
      const d52 = JSON.parse(raw52);
      if (d52?.xml) idsDe52.value = { nombre: (d52.salida || "CSTM-5-2.ids").split("/").pop(), texto: d52.xml };
    }
    const raw55 = localStorage.getItem(CLAVE_MOV_55);
    if (raw55) {
      const s = JSON.parse(raw55);
      if (Array.isArray(s.checklist)) checklist.value = s.checklist;
    }
  } catch {
    // ignorar
  }
});

watch(
  checklist,
  () => {
    try {
      localStorage.setItem(CLAVE_MOV_55, JSON.stringify({ checklist: checklist.value, actualizado: new Date().toISOString() }));
    } catch {
      // ignorar
    }
  },
  { deep: true },
);

onBeforeUnmount(() => apagar());

function cambiarPerfil(p) {
  perfil.value = p;
  if (p === "CSTM") {
    campos.value = { proyecto: "CSTM", originador: "CONS", volumen: "B01", nivel: "ZZ", tipo: "M3", rol: "A", numero: "0001" };
  } else {
    campos.value = { proyecto: "LAB01", originador: "STZ", volumen: "ZZ", nivel: "01", tipo: "M3", rol: "A", numero: "0001" };
  }
  armarNombre();
}

function armarNombre() {
  const c = campos.value;
  nombrePrueba.value = `${c.proyecto}-${c.originador}-${c.volumen}-${c.nivel}-${c.tipo}-${c.rol}-${c.numero}.ifc`;
}

async function probarNombrePython() {
  errorPrueba.value = "";
  try {
    const cfg = perfil.value === "CSTM" ? NAMING_CSTM : null;
    resultadoNombre.value = await pedir({ tipo: "verificar_nombre", nombre: nombrePrueba.value, naming: cfg });
    if (resultadoNombre.value?.passed) {
      const item = checklist.value.find((x) => x.id === "c3");
      if (item) item.hecho = true;
    }
  } catch (e) {
    errorPrueba.value = e.message;
  }
}

function elegirArchivoPiloto(e) {
  archivoPiloto.value = e.target.files?.[0] || null;
}

async function correrPruebaPiloto(conMuestra = true) {
  probandoPiloto.value = true;
  errorPrueba.value = "";
  try {
    const archivos = !conMuestra && archivoPiloto.value
      ? [{ nombre: archivoPiloto.value.name, datos: await archivoPiloto.value.arrayBuffer() }]
      : [];
    const muestras = conMuestra ? [info.value.muestras[0]] : [];
    const ids = usarIdsDe52.value && idsDe52.value
      ? { nombre: idsDe52.value.nombre, texto: idsDe52.value.texto }
      : { repo: info.value.ids_default };
    const transferir = archivos.map((a) => a.datos);
    const res = await pedir({ tipo: "auditar", archivos, muestras, ids }, transferir);
    resultadoPiloto.value = res;
    if (res.reports?.some((r) => r.verdict === "PASS")) {
      const item = checklist.value.find((x) => x.id === "c4");
      if (item) item.hecho = true;
    }
  } catch (e) {
    errorPrueba.value = e.message;
  } finally {
    probandoPiloto.value = false;
  }
}

const avanceChecklist = computed(() => {
  const ok = checklist.value.filter((c) => c.hecho).length;
  return `${ok}/${checklist.value.length}`;
});
</script>

<template>
  <section class="lab-mov" aria-label="Pruebas de movilización: convención de nombres e interoperabilidad IFC/IDS">
    <div class="panel barra-sup">
      <div>
        <h2>Laboratorio de Movilización: prueba de nombres e interoperabilidad</h2>
        <p class="nota">
          Antes de producir modelos a escala, valida la <strong>convención de nombres</strong> y corre una <strong>prueba piloto IFC + IDS</strong> usando exactamente el código Python compartido (<code>validator.naming</code> y <code>validator.audit</code>) en Pyodide.
        </p>
      </div>
      <span class="insignia clase-didactico">Checklist 5.5: {{ avanceChecklist }}</span>
    </div>

    <!-- Motor Pyodide -->
    <div v-if="estado !== 'listo'" class="panel motor-box">
      <div>
        <h3>Motor Python compartido (Pyodide)</h3>
        <p class="nota">Enciende el motor para ejecutar las validaciones reales de <code>validator/naming.py</code> y <code>validator/audit.py</code> en tu navegador.</p>
        <button v-if="estado === 'apagado' || estado === 'error'" type="button" class="boton primario" @click="encender">
          {{ estado === "error" ? "Reintentar motor" : "Encender motor de pruebas (Pyodide)" }}
        </button>
        <p v-if="estado === 'error'" class="error">{{ errorMotor }}</p>
      </div>
      <ol v-if="estado === 'cargando'" class="pasos" aria-live="polite">
        <li v-for="p in PASOS_MOTOR" :key="p.id" :class="estadoPaso(p.id)">
          <span class="punto" aria-hidden="true"></span>{{ p.texto }}
        </li>
        <li class="mono tiempo">{{ segundos }} s</li>
      </ol>
    </div>

    <!-- Panel A: Probador de nomenclatura -->
    <div class="panel">
      <div class="cab-sec">
        <div>
          <h3>1. Prueba de convención de nombres (<code>validator/naming.py</code>)</h3>
          <p class="nota">Arma un nombre de contenedor o edítalo libremente para verificar si pasa la capa 1 (N01).</p>
        </div>
        <div class="btn-grp">
          <button type="button" class="boton chico" :class="{ primario: perfil === 'CSTM' }" @click="cambiarPerfil('CSTM')">
            Perfil CS I-4 (CSTM)
          </button>
          <button type="button" class="boton chico" :class="{ primario: perfil === 'LAB01' }" @click="cambiarPerfil('LAB01')">
            Perfil lab.toml (LAB01)
          </button>
        </div>
      </div>

      <div class="campos-nombre">
        <label><span>Proyecto</span><input v-model="campos.proyecto" class="mono" @input="armarNombre" /></label>
        <label><span>Originador</span><input v-model="campos.originador" class="mono" @input="armarNombre" /></label>
        <label><span>Volumen</span><input v-model="campos.volumen" class="mono" @input="armarNombre" /></label>
        <label><span>Nivel</span><input v-model="campos.nivel" class="mono" @input="armarNombre" /></label>
        <label><span>Tipo</span><input v-model="campos.tipo" class="mono" @input="armarNombre" /></label>
        <label><span>Disciplina</span><input v-model="campos.rol" class="mono" @input="armarNombre" /></label>
        <label><span>Número</span><input v-model="campos.numero" class="mono" @input="armarNombre" /></label>
      </div>

      <div class="probar-fila">
        <label class="grow">
          <span>Nombre de archivo a verificar (puedes probar casos inválidos como <code>modelo_final_v2.ifc</code>)</span>
          <input v-model="nombrePrueba" class="mono" />
        </label>
        <button type="button" class="boton primario" :disabled="estado !== 'listo'" @click="probarNombrePython">
          Validar nombre con Python
        </button>
      </div>

      <div v-if="resultadoNombre" class="res-box" :class="resultadoNombre.passed ? 'ok' : 'mal'" role="status" aria-live="polite">
        <p class="res-tit">
          <strong>{{ resultadoNombre.passed ? "[PASS] N01 — Nombre conforme" : "[FAIL] N01 — Nombre rechazado" }}</strong>
          ({{ perfil }})
        </p>
        <ul v-if="resultadoNombre.details?.length">
          <li v-for="(d, i) in resultadoNombre.details" :key="i">{{ d }}</li>
        </ul>
      </div>
    </div>

    <!-- Panel B: Prueba piloto IFC + IDS -->
    <div class="panel">
      <h3>2. Prueba piloto de interoperabilidad IFC + IDS (5.5.3)</h3>
      <p class="nota">
        Ejecuta una auditoría piloto antes del primer hito. Si compilaste un <code>.ids</code> en 5.2, puedes probarlo aquí mismo.
      </p>

      <div class="piloto-controles">
        <label v-if="idsDe52" class="chk-inline">
          <input v-model="usarIdsDe52" type="checkbox" />
          <span>Usar el archivo <code>{{ idsDe52.nombre }}</code> compilado en 5.2</span>
        </label>

        <div class="btn-grp">
          <button type="button" class="boton primario" :disabled="estado !== 'listo' || probandoPiloto" @click="correrPruebaPiloto(true)">
            {{ probandoPiloto ? "Ejecutando piloto…" : "Correr prueba con modelo piloto válido" }}
          </button>
          <label class="boton">
            <input type="file" accept=".ifc" hidden @change="elegirArchivoPiloto" />
            {{ archivoPiloto ? archivoPiloto.name : "Elegir mi .ifc de prueba" }}
          </label>
          <button
            v-if="archivoPiloto"
            type="button"
            class="boton"
            :disabled="estado !== 'listo' || probandoPiloto"
            @click="correrPruebaPiloto(false)"
          >
            Auditar mi .ifc
          </button>
        </div>
      </div>

      <p v-if="errorPrueba" class="error">{{ errorPrueba }}</p>

      <div v-if="resultadoPiloto" class="piloto-res" aria-live="polite">
        <article v-for="rep in resultadoPiloto.reports" :key="rep.file" class="res-box" :class="rep.verdict === 'PASS' ? 'ok' : 'mal'">
          <p class="res-tit">
            <strong>{{ rep.verdict === "PASS" ? "[APROBADO]" : "[RECHAZADO]" }}</strong>
            <code class="mono">{{ rep.file }}</code> · Esquema {{ rep.schema || "desconocido" }} · IDS {{ resultadoPiloto.ids }}
          </p>
          <ul class="mini-checks">
            <li v-for="c in rep.checks" :key="c.code">
              <span class="mono"><strong>{{ c.passed ? "[PASS]" : "[FAIL]" }}</strong> {{ c.code }}</span> — {{ c.name }}
            </li>
          </ul>
        </article>
      </div>
    </div>

    <!-- Panel C: Checklist 5.5 -->
    <div class="panel">
      <h3>3. Checklist de cierre de Movilización (5.5.1–5.5.3)</h3>
      <ul class="lista-chk">
        <li v-for="item in checklist" :key="item.id">
          <label class="chk-inline">
            <input v-model="item.hecho" type="checkbox" />
            <span><strong class="mono">{{ item.etapa }}</strong> · {{ item.texto }}</span>
          </label>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.lab-mov { display: grid; gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.45rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }

.motor-box { display: grid; grid-template-columns: 1fr auto; gap: 1.25rem; align-items: start; }
.motor-box .boton { margin-top: 0.7rem; }
.pasos { list-style: none; margin: 0; padding: 0; min-width: 14rem; font-size: 0.88rem; }
.pasos li { display: flex; align-items: center; gap: 0.55rem; padding: 0.25rem 0; color: var(--tinta-2); }
.pasos li.activo { color: var(--tinta); font-weight: 700; }
.pasos li.hecho { color: var(--ok); }
.punto { width: 0.75rem; height: 0.75rem; border-radius: 50%; border: 2px solid currentColor; flex: none; }
.pasos li.hecho .punto { background: currentColor; }
.tiempo { font-size: 0.78rem; padding-left: 1.3rem; }

.cab-sec { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.9rem; }
.btn-grp { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }

.campos-nombre { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 0.9rem; }
label { display: flex; flex-direction: column; gap: 0.22rem; font-size: 0.78rem; font-weight: 600; color: var(--tinta-2); }
input {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.38rem 0.5rem;
  width: 100%;
}
.probar-fila { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem; }
.grow { flex: 1; min-width: 15rem; }

.piloto-controles { display: grid; gap: 0.75rem; margin-top: 0.8rem; }
.chk-inline { display: inline-flex; flex-direction: row; align-items: center; gap: 0.5rem; font-size: 0.9rem; color: var(--tinta); cursor: pointer; }
.chk-inline input { width: auto; accent-color: var(--azul); }

.res-box { margin-top: 0.9rem; padding: 0.75rem 0.95rem; border-radius: 5px; border: 1px solid transparent; font-size: 0.9rem; }
.res-box.ok { background: var(--ok-fondo); border-color: #a9d1b9; }
.res-box.mal { background: var(--mal-fondo); border-color: #dfafa5; }
.res-tit { margin: 0 0 0.35rem; }
.res-box.ok .res-tit strong { color: var(--ok); }
.res-box.mal .res-tit strong { color: var(--mal); }
.mini-checks { margin: 0.4rem 0 0; padding-left: 1.1rem; font-size: 0.85rem; }
.error { color: var(--mal); font-weight: 600; margin: 0.65rem 0 0; }

.lista-chk { list-style: none; margin: 0.6rem 0 0; padding: 0; display: grid; gap: 0.55rem; }

@media (max-width: 820px) {
  .motor-box { grid-template-columns: 1fr; }
  .campos-nombre { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
