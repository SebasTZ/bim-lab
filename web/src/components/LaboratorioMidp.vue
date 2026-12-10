<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { COMPONENTES_EDT, DISCIPLINAS_CSTM, PAQUETES_EDT_CSTM } from "../data/edtCstm";

const CLAVE_PREBEP_53 = "bim-lab:prebep:5-3:v1";
const CLAVE_MIDP_54 = "bim-lab:midp:5-4:v1";

const HITOS = ["H-01", "H-02", "H-03", "H-04", "H-05", "H-06", "H-07", "H-08"];
const clonar = (x) => JSON.parse(JSON.stringify(x));

const bepConfirmado = ref(false);
const bepVersion = ref("v1.0 — Contractual");
const gestorBim = ref("Gestor BIM designado (Consultor)");
const filtroDisciplina = ref("TODAS");
const filtroHito = ref("TODOS");
const paquetes = ref(clonar(PAQUETES_EDT_CSTM));
const aviso = ref("");
const infoPreBep = ref(null);

onMounted(() => {
  try {
    const raw53 = localStorage.getItem(CLAVE_PREBEP_53);
    if (raw53) {
      const p53 = JSON.parse(raw53);
      infoPreBep.value = {
        ofertante: p53.ofertante,
        totalResp: p53.respuestas?.length || 0,
      };
    }
    const raw54 = localStorage.getItem(CLAVE_MIDP_54);
    if (raw54) {
      const s = JSON.parse(raw54);
      if (typeof s.bepConfirmado === "boolean") bepConfirmado.value = s.bepConfirmado;
      if (s.bepVersion) bepVersion.value = s.bepVersion;
      if (s.gestorBim) gestorBim.value = s.gestorBim;
      if (Array.isArray(s.paquetes) && s.paquetes.length) paquetes.value = s.paquetes;
    }
  } catch {
    // ignorar
  }
});

watch(
  [bepConfirmado, bepVersion, gestorBim, paquetes],
  () => {
    try {
      localStorage.setItem(
        CLAVE_MIDP_54,
        JSON.stringify({
          bepConfirmado: bepConfirmado.value,
          bepVersion: bepVersion.value,
          gestorBim: gestorBim.value,
          paquetes: paquetes.value,
          actualizado: new Date().toISOString(),
        }),
      );
    } catch {
      // ignorar
    }
  },
  { deep: true },
);

const filtrados = computed(() =>
  paquetes.value.filter((p) => {
    if (filtroDisciplina.value !== "TODAS" && p.disciplina !== filtroDisciplina.value) return false;
    if (filtroHito.value !== "TODOS" && p.hito !== filtroHito.value) return false;
    return true;
  }),
);

const conteoTidp = computed(() =>
  DISCIPLINAS_CSTM.map((d) => ({
    ...d,
    n: paquetes.value.filter((p) => p.disciplina === d.cod).length,
  })),
);

const auditoriaMidp = computed(() => {
  const errores = [];
  const conteoCont = new Map();
  for (const p of paquetes.value) {
    const c = (p.contenedor || "").trim();
    if (!c) errores.push(`EDT ${p.cod}: falta código de contenedor.`);
    else conteoCont.set(c, (conteoCont.get(c) || 0) + 1);
    if (!p.responsable?.trim()) errores.push(`EDT ${p.cod}: falta asignar responsable.`);
    if (!p.hito) errores.push(`EDT ${p.cod}: falta hito de entrega.`);
  }
  for (const [cont, n] of conteoCont.entries()) {
    if (n > 1) errores.push(`Contenedor duplicado '${cont}' (${n} paquetes de la EDT apuntan al mismo código).`);
  }
  return {
    totalPaquetes: paquetes.value.length,
    componentesCubiertos: new Set(paquetes.value.map((p) => p.componente)).size,
    errores,
    valido: errores.length === 0,
  };
});

function restaurarEdt() {
  paquetes.value = clonar(PAQUETES_EDT_CSTM);
  filtroDisciplina.value = "TODAS";
  filtroHito.value = "TODOS";
  aviso.value = "MIDP restaurado desde los 29 paquetes de la EDT base del caso CSTM.";
}

function exportarCsv() {
  const cab = ["EDT", "Componente", "Paquete", "Disciplina", "Responsable", "Hito", "Duracion_dias", "Formato", "Contenedor_EDC", "LOIN"];
  const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = [
    cab.join(","),
    ...paquetes.value.map((p) =>
      [p.cod, COMPONENTES_EDT[p.componente] || p.componente, p.nombre, p.disciplina, p.responsable, p.hito, p.duracionDias, p.formato, p.contenedor, p.loin]
        .map(escCsv)
        .join(","),
    ),
  ].join("\n");
  const blob = new Blob(["\ufeff" + filas], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: "CSTM-MIDP-29-paquetes.csv" });
  a.click();
  URL.revokeObjectURL(url);
  aviso.value = "CSTM-MIDP-29-paquetes.csv descargado.";
}
</script>

<template>
  <section class="lab-midp" aria-label="BEP confirmado y programación TIDP/MIDP desde la EDT">
    <div class="panel barra-sup">
      <div>
        <h2>BEP confirmado + MIDP / TIDP desde la EDT (29 paquetes)</h2>
        <p class="nota">
          Consolida los <strong>TIDP</strong> de cada disciplina en el <strong>MIDP maestro</strong> del caso ficticio <strong>CS I-4 Tingo María</strong>. Cada fila corresponde a un paquete de la EDT (11 componentes, 29 paquetes).
        </p>
      </div>
      <div class="acciones-sup">
        <button type="button" class="boton chico" @click="restaurarEdt">Restaurar EDT base</button>
        <button type="button" class="boton primario chico" :disabled="!auditoriaMidp.valido" @click="exportarCsv">
          Exportar MIDP (.csv)
        </button>
      </div>
    </div>

    <p v-if="aviso" class="aviso-ok" role="status" aria-live="polite">{{ aviso }}</p>

    <!-- Confirmación del BEP contractual -->
    <div class="panel bep-box">
      <div class="bep-cab">
        <div>
          <h3>1. Confirmación del BEP contractual (5.4.1)</h3>
          <p v-if="infoPreBep" class="nota">
            Pre-BEP cargado desde 5.3: <strong>{{ infoPreBep.ofertante }}</strong> ({{ infoPreBep.totalResp }} requisitos EIR respondidos).
          </p>
          <p v-else class="nota">Puedes completar primero tu Pre-BEP en 5.3 o confirmar directamente la línea base contractual del caso CSTM.</p>
        </div>
        <label class="check-confirmar">
          <input v-model="bepConfirmado" type="checkbox" />
          <span><strong>BEP contractual confirmado por la entidad</strong></span>
        </label>
      </div>
      <div class="grid-2">
        <label>
          <span>Versión de línea base del BEP</span>
          <input v-model="bepVersion" />
        </label>
        <label>
          <span>Gestor BIM responsable del MIDP</span>
          <input v-model="gestorBim" />
        </label>
      </div>
    </div>

    <!-- Indicadores y auditoría de consistencia del MIDP -->
    <div class="resumen-midp">
      <div class="panel stat">
        <span class="mono etq">Cobertura EDT</span>
        <strong>{{ auditoriaMidp.totalPaquetes }} paquetes</strong>
        <small>{{ auditoriaMidp.componentesCubiertos }}/11 componentes cubiertos</small>
      </div>
      <div class="panel stat">
        <span class="mono etq">Estado BEP</span>
        <strong>{{ bepConfirmado ? "Confirmado" : "Borrador" }}</strong>
        <small>{{ bepVersion }}</small>
      </div>
      <div class="panel stat" :class="auditoriaMidp.valido ? 'st-ok' : 'st-mal'">
        <span class="mono etq">Integridad MIDP</span>
        <strong>{{ auditoriaMidp.valido ? "[VÁLIDO] 0 errores" : `[ERROR] ${auditoriaMidp.errores.length}` }}</strong>
        <small>{{ auditoriaMidp.valido ? "Códigos únicos, hitos y responsables completos" : auditoriaMidp.errores[0] }}</small>
      </div>
    </div>

    <!-- Filtros TIDP / MIDP -->
    <div class="panel">
      <div class="filtros-cab">
        <div>
          <h3>2. Vista {{ filtroDisciplina === "TODAS" ? "MIDP consolidado" : `TIDP · Disciplina ${filtroDisciplina}` }} ({{ filtrados.length }} entregables)</h3>
          <p class="nota">Filtra por disciplina para inspeccionar cada TIDP individual o deja "Todas" para ver el MIDP completo.</p>
        </div>
        <div class="selectores">
          <label class="inline-lbl">
            <span>TIDP / Disciplina</span>
            <select v-model="filtroDisciplina">
              <option value="TODAS">Todas (MIDP completo · {{ paquetes.length }})</option>
              <option v-for="d in conteoTidp" :key="d.cod" :value="d.cod">
                {{ d.cod }} · {{ d.nombre }} ({{ d.n }})
              </option>
            </select>
          </label>
          <label class="inline-lbl">
            <span>Hito</span>
            <select v-model="filtroHito">
              <option value="TODOS">Todos los hitos</option>
              <option v-for="h in HITOS" :key="h" :value="h">{{ h }}</option>
            </select>
          </label>
        </div>
      </div>

      <div class="tabla-wrap">
        <table>
          <thead>
            <tr>
              <th>EDT</th>
              <th>Paquete de trabajo</th>
              <th>Disc.</th>
              <th>Hito</th>
              <th>Responsable</th>
              <th>Contenedor EDC (editable)</th>
              <th>Formato / LOIN</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filtrados" :key="p.cod">
              <td class="mono cod-col">{{ p.cod }}</td>
              <td>
                <strong>{{ p.nombre }}</strong>
                <div class="sub">{{ COMPONENTES_EDT[p.componente] }}</div>
              </td>
              <td class="mono">{{ p.disciplina }}</td>
              <td>
                <select v-model="p.hito" :aria-label="`Hito de ${p.cod}`" class="hito-sel">
                  <option v-for="h in HITOS" :key="h" :value="h">{{ h }}</option>
                </select>
              </td>
              <td><input v-model="p.responsable" :aria-label="`Responsable de ${p.cod}`" /></td>
              <td><input v-model="p.contenedor" :aria-label="`Contenedor de ${p.cod}`" class="mono cont-in" /></td>
              <td>
                <span class="mono fmt">{{ p.formato }}</span>
                <div class="sub">{{ p.loin }}</div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<style scoped>
.lab-midp { display: grid; gap: 1.25rem; }
.barra-sup {
  display: flex;
  justify-content: space-between;
  align-items: start;
  flex-wrap: wrap;
  gap: 1rem;
  border-left: 5px solid var(--azul);
}
h2 { margin: 0 0 0.3rem; font-size: 1.2rem; }
h3 { margin: 0 0 0.4rem; font-size: 1.05rem; }
.nota { margin: 0; font-size: 0.88rem; color: var(--tinta-2); max-width: 72ch; }
.acciones-sup { display: flex; flex-wrap: wrap; gap: 0.45rem; }
.aviso-ok { margin: 0; padding: 0.55rem 0.85rem; border-radius: 4px; background: var(--ok-fondo); color: var(--ok); font-weight: 600; font-size: 0.9rem; }

.bep-cab { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.85rem; }
.check-confirmar {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.75rem;
  border: 1px solid var(--azul);
  border-radius: 4px;
  background: var(--papel-claro);
  color: var(--azul);
  cursor: pointer;
}
.check-confirmar input { width: auto; accent-color: var(--azul); }

.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
label { display: flex; flex-direction: column; gap: 0.22rem; font-size: 0.8rem; font-weight: 600; color: var(--tinta-2); }
input, select {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.35rem 0.48rem;
  width: 100%;
}

.resumen-midp { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
.stat { display: flex; flex-direction: column; gap: 0.2rem; }
.stat .etq { font-size: 0.74rem; text-transform: uppercase; color: var(--tinta-2); }
.stat strong { font-size: 1.25rem; color: var(--azul); }
.stat small { font-size: 0.82rem; color: var(--tinta-2); }
.st-ok { border-left: 5px solid var(--ok); }
.st-ok strong { color: var(--ok); }
.st-mal { border-left: 5px solid var(--mal); }
.st-mal strong { color: var(--mal); }

.filtros-cab { display: flex; justify-content: space-between; align-items: end; flex-wrap: wrap; gap: 0.85rem; margin-bottom: 1rem; }
.selectores { display: flex; flex-wrap: wrap; gap: 0.65rem; }
.inline-lbl { min-width: 12rem; }

.tabla-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
th, td { text-align: left; padding: 0.5rem 0.45rem; border-bottom: 1px solid var(--linea); vertical-align: top; }
th { background: var(--papel-2); color: var(--azul); font-family: var(--mono); font-size: 0.73rem; text-transform: uppercase; }
.cod-col { font-weight: 700; color: var(--azul); white-space: nowrap; }
.sub { font-size: 0.76rem; color: var(--tinta-2); margin-top: 0.15rem; }
.hito-sel { width: 5.2rem; }
.cont-in { min-width: 14.5rem; font-size: 0.8rem; }
.fmt { font-weight: 600; font-size: 0.78rem; color: var(--azul); }

@media (max-width: 820px) {
  .grid-2, .resumen-midp { grid-template-columns: 1fr; }
}
</style>
