<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { capaDe, MATRICES } from "../data/proyectos";
import { CLAVES, descargar, guardar, leer } from "../lib/navegador";

// Punto de partida de la respuesta, según quién verifica cada requisito y a qué se aplica
const METODO_QA = {
  ids: "Auditoría con el .ids antes de compartir cada revisión",
  coherencia: "Auditoría del modelo completo (capa 3) antes de compartir",
  manual: "Revisión del especialista, con acta",
};
const ENFOQUES = [
  { si: /IFCSPACE/, herramienta: "Tabla de ambientes y programa arquitectónico", responsable: "Arquitecto proyectista" },
  { si: /IFCFURNITURE|IFCMEDICALDEVICE/, herramienta: "Biblioteca de equipos con código y ambiente", responsable: "Especialista en equipamiento" },
  { si: /IFCBUILDINGSTOREY/, herramienta: "Archivo maestro de niveles y ejes compartidos", responsable: "Coordinador BIM" },
  { si: /IFCWALL/, herramienta: "Perfil de exportación IFC con los conjuntos de propiedades mapeados", responsable: "Arquitecto e ing. estructural" },
  { si: /IFCDOOR/, herramienta: "Familias de puertas con el ancho de vano parametrizado", responsable: "Arquitecto proyectista" },
];
const responder = (r) => {
  const enfoque = ENFOQUES.find((e) => e.si.test([r.aplica_a ?? ""].flat().join(" ")));
  return {
    reqId: r.id,
    reqNombre: r.nombre,
    respondeA: r.responde_a,
    herramienta: enfoque?.herramienta ?? "Plantilla del proyecto en el software de autoría",
    esquemaIfc: "IFC4",
    responsable: enfoque?.responsable ?? "Gestor BIM",
    metodoQa: METODO_QA[capaDe(r)],
    // El conjunto propio de ambientes se debe probar antes de comprometerse
    cumplimiento: (r.exige ?? []).some((e) => e.pset?.startsWith("CSTM_")) ? "Requiere ajuste en 5.5" : "Cumple",
  };
};
const RESPUESTAS_INICIALES = MATRICES.CSTM.requisito.map(responder);

const CCA_INICIAL = [
  { rol: "Gestor BIM", disciplina: "Gestión de información", nivel: "Avanzado", experienciaAnios: 5, disponibilidad: "100 %" },
  { rol: "Coordinador BIM", disciplina: "Federación y BCF", nivel: "Intermedio", experienciaAnios: 3, disponibilidad: "100 %" },
  { rol: "Autores Arquitectura / Estructuras", disciplina: "A / S", nivel: "Intermedio", experienciaAnios: 4, disponibilidad: "100 %" },
  { rol: "Autores Instalaciones (II.SS., II.EE., II.MM.)", disciplina: "P / E / M", nivel: "Intermedio", experienciaAnios: 3, disponibilidad: "80 %" },
  { rol: "Especialista en Equipamiento Biomédico", disciplina: "Y", nivel: "Básico", experienciaAnios: 2, disponibilidad: "60 %" },
];

const RIESGOS_INICIALES = [
  { id: "RB-01", riesgo: "Pérdida de Pset_WallCommon o de CSTM_Ambiente al exportar IFC", mitigacion: "Ejecutar prueba piloto de exportación e IDS en semana 1 (Movilización 5.5)." },
  { id: "RB-02", riesgo: "Cruces entre gases medicinales, ductos y vigas estructurales", mitigacion: "Sesiones semanales de federación y seguimiento BCF desde H-04." },
  { id: "RB-03", riesgo: "Curva de aprendizaje del EDC en especialistas con nivel básico", mitigacion: "Inducción práctica y guía rápida en movilización (H-01)." },
];

const clonar = (x) => JSON.parse(JSON.stringify(x));

const ofertante = ref("Consorcio Consultor Salud (caso ficticio)");
const estrategiaFederacion = ref("Federación semanal por bloques (B01 asistencial, B02 servicios) en IFC 4 con incidencias en BCF.");
const respuestas = ref(clonar(RESPUESTAS_INICIALES));
const cca = ref(clonar(CCA_INICIAL));
const riesgos = ref(clonar(RIESGOS_INICIALES));
const aviso = ref("");
const hayEir52 = ref(false);

onMounted(() => {
  hayEir52.value = !!leer(CLAVES.eir)?.matriz?.requisito?.length;
  const s = leer(CLAVES.prebep);
  if (!s?.respuestas?.length) return;
  ofertante.value = s.ofertante;
  estrategiaFederacion.value = s.estrategiaFederacion;
  respuestas.value = s.respuestas;
  cca.value = s.cca;
  riesgos.value = s.riesgos;
});

watch(
  [ofertante, estrategiaFederacion, respuestas, cca, riesgos],
  () =>
    guardar(CLAVES.prebep, {
      ofertante: ofertante.value,
      estrategiaFederacion: estrategiaFederacion.value,
      respuestas: respuestas.value,
      cca: cca.value,
      riesgos: riesgos.value,
    }),
  { deep: true },
);

function importarEirDe52() {
  respuestas.value = leer(CLAVES.eir).matriz.requisito.map(responder);
  aviso.value = `Se cargaron ${respuestas.value.length} requisitos desde tu EIR de 5.2.`;
}

function restaurar() {
  ofertante.value = "Consorcio Consultor Salud (caso ficticio)";
  estrategiaFederacion.value = "Federación semanal por bloques (B01 asistencial, B02 servicios) en IFC 4 con incidencias en BCF.";
  respuestas.value = clonar(RESPUESTAS_INICIALES);
  cca.value = clonar(CCA_INICIAL);
  riesgos.value = clonar(RIESGOS_INICIALES);
  aviso.value = "Pre-BEP restaurado a valores iniciales del caso CSTM.";
}

const resumenEvaluacion = computed(() => {
  const total = respuestas.value.length;
  const completos = respuestas.value.filter((r) => r.herramienta.trim() && r.responsable.trim() && r.metodoQa.trim()).length;
  const cumpleDirecto = respuestas.value.filter((r) => r.cumplimiento === "Cumple").length;
  const brechasCca = cca.value.filter((c) => c.nivel === "Básico").length;
  return { total, completos, cumpleDirecto, brechasCca };
});

function descargarJson() {
  const payload = {
    documento: "Pre-BEP (Plan de Ejecución BIM previo a la designación)",
    caso: "CS I-4 Tingo María (CSTM · CUI 2550234 ficticio)",
    clase: "PROPUESTA",
    ofertante: ofertante.value,
    estrategiaFederacion: estrategiaFederacion.value,
    respuestasEir: respuestas.value,
    evaluacionCca: cca.value,
    riesgosEntrega: riesgos.value,
  };
  descargar("CSTM-Pre-BEP.json", JSON.stringify(payload, null, 2), "application/json");
  aviso.value = "CSTM-Pre-BEP.json descargado y guardado localmente para confirmar en 5.4.";
}
</script>

<template>
  <section class="lab-prebep" aria-label="Constructor de Pre-BEP y CCA">
    <div class="panel barra-sup">
      <div>
        <h2>Constructor de Pre-BEP y Evaluación de Capacidades (CCA)</h2>
        <p class="nota">
          Como postor (Parte designada principal), declara punto por punto cómo responderás al EIR del caso <strong>CS I-4 Tingo María</strong>. Tu respuesta se guarda en este navegador para confirmarla como BEP contractual en <strong>5.4</strong>.
        </p>
      </div>
      <div class="acciones-sup">
        <button v-if="hayEir52" type="button" class="boton chico" @click="importarEirDe52">Importar EIR de 5.2</button>
        <button type="button" class="boton chico" @click="restaurar">Restaurar caso</button>
        <button type="button" class="boton primario chico" @click="descargarJson">Descargar Pre-BEP (.json)</button>
      </div>
    </div>

    <p v-if="aviso" class="aviso-ok" role="status" aria-live="polite">{{ aviso }}</p>

    <!-- Resumen de preparación -->
    <div class="kpis-pre">
      <div class="panel kpi">
        <span class="mono etq">Respuesta al EIR</span>
        <strong>{{ resumenEvaluacion.completos }}/{{ resumenEvaluacion.total }}</strong>
        <small>requisitos respondidos con método QA</small>
      </div>
      <div class="panel kpi">
        <span class="mono etq">Cumplimiento directo</span>
        <strong>{{ resumenEvaluacion.cumpleDirecto }}/{{ resumenEvaluacion.total }}</strong>
        <small>sin ajustes pendientes en movilización</small>
      </div>
      <div class="panel kpi">
        <span class="mono etq">Brechas CCA detectadas</span>
        <strong>{{ resumenEvaluacion.brechasCca }}</strong>
        <small>roles en nivel básico (planificar capacitación en 5.5)</small>
      </div>
    </div>

    <!-- Datos generales -->
    <div class="panel">
      <h3>1. Estrategia general de la oferta</h3>
      <div class="grid-2">
        <label>
          <span>Postor / Consorcio (ficticio)</span>
          <input v-model="ofertante" />
        </label>
        <label>
          <span>Estrategia de federación y coordinación</span>
          <input v-model="estrategiaFederacion" />
        </label>
      </div>
    </div>

    <!-- Matriz de respuesta al EIR -->
    <div class="panel">
      <h3>2. Respuesta punto por punto a cada requisito EIR</h3>
      <div class="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>Regla / PIR</th>
              <th>Herramienta / enfoque</th>
              <th>IFC</th>
              <th>Responsable</th>
              <th>Control de calidad (QA)</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(r, i) in respuestas" :key="i">
              <td>
                <strong class="mono">{{ r.reqId }}</strong>
                <div class="sub">{{ r.reqNombre }} ({{ r.respondeA }})</div>
              </td>
              <td><input v-model="r.herramienta" :aria-label="`Herramienta para ${r.reqId}`" /></td>
              <td>
                <select v-model="r.esquemaIfc" :aria-label="`Esquema IFC para ${r.reqId}`">
                  <option value="IFC4">IFC4</option>
                  <option value="IFC2X3">IFC2X3</option>
                </select>
              </td>
              <td><input v-model="r.responsable" :aria-label="`Responsable para ${r.reqId}`" /></td>
              <td><input v-model="r.metodoQa" :aria-label="`Método QA para ${r.reqId}`" /></td>
              <td>
                <select v-model="r.cumplimiento" :aria-label="`Cumplimiento para ${r.reqId}`">
                  <option value="Cumple">Cumple</option>
                  <option value="Requiere ajuste en 5.5">Requiere ajuste en 5.5</option>
                  <option value="Observación al EIR">Observación al EIR</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- CCA y riesgos -->
    <div class="doble">
      <section class="panel">
        <h3>3. Evaluación de Capacidades y Competencias (CCA)</h3>
        <div class="tabla-wrap">
          <table>
            <thead>
              <tr>
                <th>Rol BIM</th>
                <th>Nivel CCA</th>
                <th>Exp. (años)</th>
                <th>Disp.</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(c, i) in cca" :key="i">
                <td>
                  <strong>{{ c.rol }}</strong>
                  <div class="sub">{{ c.disciplina }}</div>
                </td>
                <td>
                  <select v-model="c.nivel" :aria-label="`Nivel CCA de ${c.rol}`">
                    <option value="Avanzado">Avanzado</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Básico">Básico</option>
                  </select>
                </td>
                <td><input v-model.number="c.experienciaAnios" type="number" min="0" max="40" class="num-in" /></td>
                <td><input v-model="c.disponibilidad" class="disp-in" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="panel">
        <h3>4. Registro inicial de riesgos de entrega</h3>
        <ul class="riesgos">
          <li v-for="(rk, i) in riesgos" :key="i">
            <span class="mono r-id">{{ rk.id }}</span>
            <label>
              <span>Riesgo identificado</span>
              <input v-model="rk.riesgo" />
            </label>
            <label>
              <span>Acción de mitigación propuesta</span>
              <input v-model="rk.mitigacion" />
            </label>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>

<style scoped>
.lab-prebep { display: grid; gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.7rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.acciones-sup { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; font-size: 0.9rem; }

.kpis-pre { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.kpi { display: flex; flex-direction: column; gap: 0.2rem; }
.kpi .etq { font-size: 0.74rem; text-transform: uppercase; color: var(--tinta-2); }
.kpi strong { font-size: 1.5rem; color: var(--azul); }
.kpi small { font-size: 0.82rem; color: var(--tinta-2); }

.grid-2 { display: grid; grid-template-columns: 1fr 1.6fr; gap: 0.85rem; }
label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.8rem; font-weight: 600; color: var(--tinta-2); }
input, select {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.36rem 0.48rem;
  width: 100%;
}

.tabla-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
th, td { text-align: left; padding: 0.5rem 0.45rem; border-bottom: 1px solid var(--linea); vertical-align: top; }
th { background: var(--papel-2); color: var(--azul); font-family: var(--mono); font-size: 0.74rem; text-transform: uppercase; }
.sub { font-size: 0.78rem; color: var(--tinta-2); margin-top: 0.15rem; }
.num-in { width: 4.5rem; }
.disp-in { width: 5.5rem; }

.doble { display: grid; grid-template-columns: 1.15fr 1fr; gap: 1.25rem; }
.riesgos { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.75rem; }
.riesgos li { border: 1px solid var(--linea); border-radius: 5px; padding: 0.7rem; background: var(--papel-claro); display: grid; gap: 0.45rem; }
.r-id { font-weight: 700; font-size: 0.8rem; color: var(--azul); }

@media (max-width: 820px) {
  .kpis-pre, .grid-2, .doble { grid-template-columns: 1fr; }
}
</style>
