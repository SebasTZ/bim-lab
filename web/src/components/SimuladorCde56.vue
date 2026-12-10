<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

const CLAVE_AUD = "bim-lab:auditoria:5-6:v1";
const CLAVE_CDE = "bim-lab:cde:5-6:v1";

const CONTENEDORES_BASE = [
  {
    archivo: "LAB01-STZ-ZZ-01-M3-A-0001.ifc",
    disciplina: "Arquitectura (ejemplo válido)",
    revision: "P01.01",
    veredictoQa: "PENDIENTE",
    reglas: "Sin auditar aún",
    estadoCde: "Trabajo en progreso",
  },
  {
    archivo: "modelo_final_v2.ifc",
    disciplina: "Arquitectura (ejemplo con fallos)",
    revision: "P01.01",
    veredictoQa: "PENDIENTE",
    reglas: "Sin auditar aún",
    estadoCde: "Trabajo en progreso",
  },
];

const contenedores = ref(JSON.parse(JSON.stringify(CONTENEDORES_BASE)));
const mensaje = ref("");

function aplicarAuditoria(datos) {
  if (!datos?.reports?.length) return;
  for (const rep of datos.reports) {
    const cumplidas = rep.checks.filter((c) => c.passed).length;
    const total = rep.checks.length;
    const existente = contenedores.value.find((c) => c.archivo === rep.file);
    if (existente) {
      existente.veredictoQa = rep.verdict;
      existente.reglas = `${cumplidas}/${total} reglas`;
      if (rep.verdict !== "PASS" && existente.estadoCde === "Compartido") {
        existente.estadoCde = "Trabajo en progreso";
      }
    } else {
      contenedores.value.push({
        archivo: rep.file,
        disciplina: `Auditado (${rep.schema || "IFC"})`,
        revision: "P01.01",
        veredictoQa: rep.verdict,
        reglas: `${cumplidas}/${total} reglas`,
        estadoCde: "Trabajo en progreso",
      });
    }
  }
  guardar();
}

function guardar() {
  try {
    localStorage.setItem(CLAVE_CDE, JSON.stringify(contenedores.value));
  } catch {
    // ignorar
  }
}

function alEventoAuditoria(e) {
  aplicarAuditoria(e.detail);
  mensaje.value = "Resultados del validador sincronizados con el simulador del CDE.";
}

onMounted(() => {
  try {
    const rawCde = localStorage.getItem(CLAVE_CDE);
    if (rawCde) {
      const arr = JSON.parse(rawCde);
      if (Array.isArray(arr) && arr.length) contenedores.value = arr;
    }
    const rawAud = localStorage.getItem(CLAVE_AUD);
    if (rawAud) aplicarAuditoria(JSON.parse(rawAud));
  } catch {
    // ignorar
  }
  window.addEventListener("bim-lab:auditoria-5-6", alEventoAuditoria);
});

onBeforeUnmount(() => {
  window.removeEventListener("bim-lab:auditoria-5-6", alEventoAuditoria);
});

function promoverACompartido(c) {
  if (c.veredictoQa !== "PASS") return;
  c.estadoCde = "Compartido";
  c.revision = "P01";
  guardar();
  mensaje.value = `${c.archivo} promovido de Trabajo en progreso a Compartido (revisión ${c.revision}).`;
}

function devolverAWip(c) {
  c.estadoCde = "Trabajo en progreso";
  c.revision = "P02.01";
  guardar();
  mensaje.value = `${c.archivo} devuelto a Trabajo en progreso con nueva revisión ${c.revision} para corrección.`;
}

function reiniciarSimulador() {
  contenedores.value = JSON.parse(JSON.stringify(CONTENEDORES_BASE));
  try {
    localStorage.removeItem(CLAVE_CDE);
  } catch {
    // ignorar
  }
  mensaje.value = "Simulador reiniciado. Corre el validador arriba para habilitar la compuerta WIP → Compartido.";
}
</script>

<template>
  <section class="panel cde-sim" aria-labelledby="titulo-cde-sim">
    <div class="cab-cde">
      <div>
        <span class="insignia clase-didactico">Simulador conceptual · Git no es el CDE</span>
        <h2 id="titulo-cde-sim">Simulador de estados del CDE / EDC (compuerta 5.6.4)</h2>
        <p class="nota">
          Un contenedor solo puede promoverse de <strong>Trabajo en progreso (WIP)</strong> a <strong>Compartido</strong> si aprobó el control de calidad (QA) en el validador de arriba.
          El paso posterior a <strong>Publicado</strong> ocurre en la Actividad <a href="/actividad/5-7/laboratorio">5.7 Entrega del modelo</a>.
        </p>
      </div>
      <button type="button" class="boton chico" @click="reiniciarSimulador">Reiniciar simulador</button>
    </div>

    <p v-if="mensaje" class="msg-cde" role="status" aria-live="polite">{{ mensaje }}</p>

    <div class="carriles">
      <div class="carril wip">
        <h3>1. Trabajo en progreso (WIP)</h3>
        <p class="sub">Producción interna del autor · No visible para coordinación</p>
      </div>
      <div class="flecha" aria-hidden="true">→ QA PASS →</div>
      <div class="carril comp">
        <h3>2. Compartido</h3>
        <p class="sub">Aprobado por jefe de especialidad · Listo para federación BCF y envío a 5.7</p>
      </div>
    </div>

    <div class="tabla-wrap">
      <table>
        <thead>
          <tr>
            <th>Contenedor</th>
            <th>Rev.</th>
            <th>Veredicto QA (5.6.3)</th>
            <th>Estado CDE</th>
            <th>Acción (compuerta 5.6.4)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in contenedores" :key="c.archivo">
            <td>
              <strong class="mono">{{ c.archivo }}</strong>
              <div class="sub">{{ c.disciplina }}</div>
            </td>
            <td class="mono">{{ c.revision }}</td>
            <td>
              <span
                class="pill"
                :class="{
                  'p-ok': c.veredictoQa === 'PASS',
                  'p-mal': c.veredictoQa === 'FAIL',
                  'p-pend': c.veredictoQa === 'PENDIENTE',
                }"
              >
                {{ c.veredictoQa === "PASS" ? "[PASS]" : c.veredictoQa === "FAIL" ? "[FAIL]" : "[PENDIENTE]" }} {{ c.reglas }}
              </span>
            </td>
            <td>
              <span class="estado-cde mono" :class="c.estadoCde === 'Compartido' ? 'st-comp' : 'st-wip'">
                {{ c.estadoCde }}
              </span>
            </td>
            <td>
              <button
                v-if="c.estadoCde !== 'Compartido'"
                type="button"
                class="boton primario chico"
                :disabled="c.veredictoQa !== 'PASS'"
                @click="promoverACompartido(c)"
              >
                {{ c.veredictoQa === "PASS" ? "Promover a Compartido" : "Bloqueado (requiere PASS)" }}
              </button>
              <button v-else type="button" class="boton chico" @click="devolverAWip(c)">
                Devolver a WIP (nueva rev.)
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.cde-sim { margin-top: 2rem; border-top: 4px solid var(--azul); }
.cab-cde { display: flex; justify-content: space-between; align-items: start; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 1rem; }
h2 { margin: 0.35rem 0 0.25rem; font-size: 1.2rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.msg-cde { margin: 0 0 0.9rem; padding: 0.5rem 0.75rem; border-radius: 4px; background: var(--azul-suave); color: var(--azul); font-size: 0.88rem; font-weight: 600; }

.carriles {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.carril { padding: 0.7rem 0.9rem; border-radius: 5px; border: 1px solid var(--linea); background: var(--papel-claro); }
.carril.wip { border-left: 4px solid var(--aviso); }
.carril.comp { border-left: 4px solid var(--azul); }
.carril h3 { margin: 0 0 0.15rem; font-size: 0.92rem; }
.flecha { font-family: var(--mono); font-size: 0.78rem; font-weight: 700; color: var(--ok); text-align: center; }

.tabla-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
th, td { text-align: left; padding: 0.55rem 0.5rem; border-bottom: 1px solid var(--linea); vertical-align: middle; }
th { background: var(--papel-2); color: var(--azul); font-family: var(--mono); font-size: 0.74rem; text-transform: uppercase; }
.sub { font-size: 0.78rem; color: var(--tinta-2); margin: 0.1rem 0 0; }

.pill { display: inline-block; padding: 0.16rem 0.48rem; border-radius: 3px; font-family: var(--mono); font-size: 0.75rem; font-weight: 700; }
.p-ok { background: var(--ok-fondo); color: var(--ok); }
.p-mal { background: var(--mal-fondo); color: var(--mal); }
.p-pend { background: var(--papel-2); color: var(--tinta-2); }

.estado-cde { display: inline-block; padding: 0.18rem 0.5rem; border-radius: 3px; font-size: 0.76rem; font-weight: 700; }
.st-wip { background: var(--aviso-fondo); color: var(--aviso); }
.st-comp { background: var(--azul-suave); color: var(--azul); }

@media (max-width: 720px) {
  .carriles { grid-template-columns: 1fr; }
}
</style>
