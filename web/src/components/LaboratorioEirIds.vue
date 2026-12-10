<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { PASOS_MOTOR, usarMotor } from "../lib/motorCliente";

const CLAVE_PIR_51 = "bim-lab:pir:5-1:v1";
const CLAVE_EIR_52 = "bim-lab:eir-ids:5-2:v1";

const { estado, info, errorMotor, segundos, encender, pedir, estadoPaso, apagar } = usarMotor();

const PLANTILLA_CSTM = {
  proyecto: "CSTM",
  titulo: "CS I-4 Tingo María - Requisitos mínimos de intercambio (EIR)",
  hito: "H-03 / H-04 Expediente técnico",
  clase: "PROPUESTA",
  necesidades: [
    { id: "PIR-01", pregunta: "¿La entrega pertenece al expediente técnico del Centro de Salud I-4 Tingo María?", decision: "Registrar el contenedor en el expediente correcto dentro del EDC." },
    { id: "PIR-02", pregunta: "¿Cada ambiente asistencial declara su código y nombre conforme al programa médico arquitectónico?", decision: "Validar cobertura de UPSS y áreas mínimas." },
    { id: "PIR-03", pregunta: "¿Qué niveles y elevaciones conforman el bloque asistencial?", decision: "Compatibilizar alturas libres entre especialidades." },
    { id: "PIR-04", pregunta: "¿Qué muros son exteriores y cuáles son portantes?", decision: "Coordinar envolvente térmica y sistema sismorresistente." },
  ],
  requisitos: [
    {
      id: "R01",
      nombre: "Código de proyecto CSTM",
      responde_a: "PIR-01",
      clase: "PROPUESTA",
      fuente: "Estándar de información del caso ficticio CSTM",
      aplica_a: "IFCPROJECT",
      min_ocurrencias: 1,
      descripcion: "El IfcProject debe declarar el código del proyecto CSTM.",
      instrucciones: "Configure el atributo Name de IfcProject con el código CSTM antes de exportar.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Name",
      exige_patron: "CSTM",
      exige_tipo_dato: "",
    },
    {
      id: "R02",
      nombre: "Ambientes asistenciales identificados",
      responde_a: "PIR-02",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a NTS N° 113-MINSA/DGIEM-V.01",
      aplica_a: "IFCSPACE",
      min_ocurrencias: 1,
      descripcion: "Cada IfcSpace del establecimiento debe declarar su nombre o código de ambiente.",
      instrucciones: "Complete Name y LongName en cada ambiente (IfcSpace) antes de exportar a IFC.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Name",
      exige_patron: "",
      exige_tipo_dato: "",
    },
    {
      id: "R03",
      nombre: "Niveles con elevación definida",
      responde_a: "PIR-03",
      clase: "PROPUESTA",
      fuente: "Pendiente de amarre a NTS N° 113-MINSA/DGIEM-V.01",
      aplica_a: "IFCBUILDINGSTOREY",
      min_ocurrencias: 1,
      descripcion: "Cada IfcBuildingStorey debe declarar su elevación en metros.",
      instrucciones: "Asigne la elevación de cada nivel antes de exportar.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Elevation",
      exige_patron: "",
      exige_tipo_dato: "",
    },
    {
      id: "R04",
      nombre: "Muros portantes y exteriores",
      responde_a: "PIR-04",
      clase: "PROPUESTA",
      fuente: "Criterio de compatibilización arquitectura-estructuras",
      aplica_a: "IFCWALL, IFCWALLSTANDARDCASE",
      min_ocurrencias: 0,
      descripcion: "Todo muro debe declarar si es portante mediante Pset_WallCommon.LoadBearing.",
      instrucciones: "Active el mapeo de Pset_WallCommon.LoadBearing en su perfil de exportación IFC.",
      exige_tipo: "propiedad",
      exige_pset: "Pset_WallCommon",
      exige_nombre: "LoadBearing",
      exige_patron: "",
      exige_tipo_dato: "IFCBOOLEAN",
    },
  ],
};

const PLANTILLA_LAB01 = {
  proyecto: "LAB01",
  titulo: "LAB01 - Requisitos mínimos de entrega (arquitectura)",
  hito: "Diseño - Entrega 01",
  clase: "DIDACTICO",
  necesidades: [
    { id: "PIR-01", pregunta: "¿La entrega pertenece a este proyecto?", decision: "Registrar la entrega en el expediente correcto" },
    { id: "PIR-02", pregunta: "¿En qué nivel del edificio está cada elemento?", decision: "Coordinar especialidades y metrar por piso" },
    { id: "PIR-03", pregunta: "¿Se puede identificar cada muro en planos y metrados?", decision: "Vincular el modelo con el presupuesto y las observaciones" },
    { id: "PIR-04", pregunta: "¿Qué muros son exteriores y cuáles son portantes?", decision: "Revisar la envolvente y la estructura" },
  ],
  requisitos: [
    {
      id: "R01",
      nombre: "Código de proyecto",
      responde_a: "PIR-01",
      clase: "DIDACTICO",
      fuente: "Ejemplo del laboratorio",
      aplica_a: "IFCPROJECT",
      min_ocurrencias: 1,
      descripcion: "El IfcProject debe llevar el código asignado al proyecto.",
      instrucciones: "Escriba el código del proyecto (ej. LAB01) en Name.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Name",
      exige_patron: "[A-Z]{3}[0-9]{2}",
      exige_tipo_dato: "",
    },
    {
      id: "R02",
      nombre: "Niveles definidos",
      responde_a: "PIR-02",
      clase: "DIDACTICO",
      fuente: "Ejemplo del laboratorio",
      aplica_a: "IFCBUILDINGSTOREY",
      min_ocurrencias: 1,
      descripcion: "Debe existir al menos un nivel con nombre.",
      instrucciones: "Defina los niveles y asígneles Name.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Name",
      exige_patron: "",
      exige_tipo_dato: "",
    },
    {
      id: "R03",
      nombre: "Nomenclatura de muros",
      responde_a: "PIR-03",
      clase: "DIDACTICO",
      fuente: "Ejemplo del laboratorio",
      aplica_a: "IFCWALL, IFCWALLSTANDARDCASE",
      min_ocurrencias: 1,
      descripcion: "Cada muro debe nombrarse MUR-###.",
      instrucciones: "Use prefijo MUR- seguido de tres dígitos.",
      exige_tipo: "atributo",
      exige_pset: "",
      exige_nombre: "Name",
      exige_patron: "MUR-[0-9]{3}",
      exige_tipo_dato: "",
    },
    {
      id: "R04",
      nombre: "Propiedades obligatorias de muros",
      responde_a: "PIR-04",
      clase: "DIDACTICO",
      fuente: "Ejemplo del laboratorio",
      aplica_a: "IFCWALL, IFCWALLSTANDARDCASE",
      min_ocurrencias: 0,
      descripcion: "Todo muro declara LoadBearing en Pset_WallCommon.",
      instrucciones: "Complete LoadBearing en Pset_WallCommon antes de exportar.",
      exige_tipo: "propiedad",
      exige_pset: "Pset_WallCommon",
      exige_nombre: "LoadBearing",
      exige_patron: "",
      exige_tipo_dato: "IFCBOOLEAN",
    },
  ],
};

const clonar = (x) => JSON.parse(JSON.stringify(x));

const plantilla = ref("CSTM");
const proyecto = ref(PLANTILLA_CSTM.proyecto);
const titulo = ref(PLANTILLA_CSTM.titulo);
const hito = ref(PLANTILLA_CSTM.hito);
const claseMeta = ref(PLANTILLA_CSTM.clase);
const necesidades = ref(clonar(PLANTILLA_CSTM.necesidades));
const requisitos = ref(clonar(PLANTILLA_CSTM.requisitos));

const compilando = ref(false);
const errorCompilacion = ref("");
const resultadoIds = ref(null);
const aviso = ref("");
const hayPir51 = ref(false);

onMounted(() => {
  try {
    const raw51 = localStorage.getItem(CLAVE_PIR_51);
    if (raw51) {
      const p51 = JSON.parse(raw51);
      if (Array.isArray(p51?.necesidades) && p51.necesidades.length) hayPir51.value = true;
    }
    const raw52 = localStorage.getItem(CLAVE_EIR_52);
    if (raw52) {
      const saved = JSON.parse(raw52);
      if (saved?.requisitos?.length) {
        proyecto.value = saved.proyecto || proyecto.value;
        titulo.value = saved.titulo || titulo.value;
        hito.value = saved.hito || hito.value;
        claseMeta.value = saved.claseMeta || claseMeta.value;
        necesidades.value = saved.necesidades || necesidades.value;
        requisitos.value = saved.requisitos;
        if (saved.xml) {
          resultadoIds.value = {
            xml: saved.xml,
            reglas: saved.requisitos.length,
            necesidades: (saved.necesidades || []).length,
            xsd_valido: true,
            salida: saved.salida || `ids/${proyecto.value}-requisitos.ids`,
          };
        }
      }
    }
  } catch {
    // localStorage no disponible
  }
});

onBeforeUnmount(() => apagar());

function cargarPlantilla(cual) {
  const src = cual === "LAB01" ? PLANTILLA_LAB01 : PLANTILLA_CSTM;
  plantilla.value = cual;
  proyecto.value = src.proyecto;
  titulo.value = src.titulo;
  hito.value = src.hito;
  claseMeta.value = src.clase;
  necesidades.value = clonar(src.necesidades);
  requisitos.value = clonar(src.requisitos);
  resultadoIds.value = null;
  errorCompilacion.value = "";
  aviso.value = "";
}

function importarPirDe51() {
  try {
    const raw = localStorage.getItem(CLAVE_PIR_51);
    if (!raw) return;
    const p51 = JSON.parse(raw);
    if (!Array.isArray(p51?.necesidades) || !p51.necesidades.length) return;
    proyecto.value = p51.proyecto || "CSTM";
    necesidades.value = p51.necesidades.map((n) => ({
      id: n.id,
      pregunta: n.pregunta,
      decision: n.decision || "Tomar decisión de hito",
    }));
    // Asegurar al menos un requisito por cada necesidad importada
    const cubiertas = new Set(requisitos.value.map((r) => r.responde_a));
    necesidades.value.forEach((n, idx) => {
      if (!cubiertas.has(n.id)) {
        requisitos.value.push({
          id: `R${String(requisitos.value.length + 1).padStart(2, "0")}`,
          nombre: `Regla para ${n.id}`,
          responde_a: n.id,
          clase: "PROPUESTA",
          fuente: "Derivado de matriz PIR 5.1",
          aplica_a: idx === 0 ? "IFCPROJECT" : "IFCSPACE",
          min_ocurrencias: 1,
          descripcion: `Verifica en el modelo IFC la necesidad ${n.id}.`,
          instrucciones: "Complete los atributos exigidos antes de exportar.",
          exige_tipo: "atributo",
          exige_pset: "",
          exige_nombre: "Name",
          exige_patron: "",
          exige_tipo_dato: "",
        });
      }
    });
    aviso.value = `Se importaron ${necesidades.value.length} necesidades PIR desde tu borrador de 5.1.`;
  } catch {
    // ignorar
  }
}

function agregarRequisito() {
  const sig = `R${String(requisitos.value.length + 1).padStart(2, "0")}`;
  requisitos.value.push({
    id: sig,
    nombre: "Nuevo requisito EIR",
    responde_a: necesidades.value[0]?.id || "PIR-01",
    clase: claseMeta.value,
    fuente: "Borrador del laboratorio 5.2",
    aplica_a: "IFCSPACE",
    min_ocurrencias: 1,
    descripcion: "Describe qué debe cumplir el elemento IFC.",
    instrucciones: "Indica al autor cómo corregir si falla.",
    exige_tipo: "atributo",
    exige_pset: "",
    exige_nombre: "Name",
    exige_patron: "",
    exige_tipo_dato: "",
  });
}

function eliminarRequisito(idx) {
  if (requisitos.value.length <= 1) return;
  requisitos.value.splice(idx, 1);
}

const esc = (s) =>
  String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ")
    .trim();

const tomlMaestro = computed(() => {
  const proy = (proyecto.value || "CSTM").trim().toUpperCase();
  const lineas = [
    `[meta]`,
    `proyecto    = "${esc(proy)}"`,
    `titulo      = "${esc(titulo.value)}"`,
    `version     = "1.0.0"`,
    `fecha       = "2026-12-10"`,
    `hito        = "${esc(hito.value)}"`,
    `proposito   = "EIR verificable generado en bim-lab (Actividad 5.2)"`,
    `ifc_version = ["IFC2X3", "IFC4"]`,
    `clase       = "${esc(claseMeta.value)}"`,
    `salida      = "ids/${esc(proy)}-requisitos.ids"`,
    ``,
  ];

  for (const n of necesidades.value) {
    lineas.push(`[[necesidad]]`);
    lineas.push(`id       = "${esc(n.id)}"`);
    lineas.push(`pregunta = "${esc(n.pregunta)}"`);
    lineas.push(`decision = "${esc(n.decision)}"`);
    lineas.push(``);
  }

  for (const r of requisitos.value) {
    const clases = String(r.aplica_a || "")
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const aplicaToml = clases.length > 1 ? `[${clases.map((c) => `"${esc(c)}"`).join(", ")}]` : `"${esc(clases[0] || "IFCPROJECT")}"`;

    lineas.push(`[[requisito]]`);
    lineas.push(`id              = "${esc(r.id)}"`);
    lineas.push(`nombre          = "${esc(r.nombre)}"`);
    lineas.push(`responde_a      = "${esc(r.responde_a)}"`);
    lineas.push(`clase           = "${esc(r.clase)}"`);
    lineas.push(`fuente          = "${esc(r.fuente)}"`);
    lineas.push(`aplica_a        = ${aplicaToml}`);
    lineas.push(`min_ocurrencias = ${Number(r.min_ocurrencias) || 0}`);
    lineas.push(`descripcion     = "${esc(r.descripcion)}"`);
    lineas.push(`instrucciones   = "${esc(r.instrucciones)}"`);
    lineas.push(``);
    lineas.push(`  [[requisito.exige]]`);
    lineas.push(`  tipo   = "${esc(r.exige_tipo)}"`);
    if (r.exige_tipo === "propiedad") {
      lineas.push(`  pset   = "${esc(r.exige_pset)}"`);
      if (r.exige_tipo_dato) lineas.push(`  tipo_dato = "${esc(r.exige_tipo_dato)}"`);
    }
    lineas.push(`  nombre = "${esc(r.exige_nombre)}"`);
    if (r.exige_patron) lineas.push(`  patron = "${esc(r.exige_patron)}"`);
    lineas.push(``);
  }
  return lineas.join("\n");
});

async function compilarIds() {
  compilando.value = true;
  errorCompilacion.value = "";
  aviso.value = "";
  try {
    const res = await pedir({ tipo: "generar_ids", toml: tomlMaestro.value });
    resultadoIds.value = res;
    try {
      localStorage.setItem(
        CLAVE_EIR_52,
        JSON.stringify({
          proyecto: proyecto.value,
          titulo: titulo.value,
          hito: hito.value,
          claseMeta: claseMeta.value,
          necesidades: necesidades.value,
          requisitos: requisitos.value,
          salida: res.salida,
          xml: res.xml,
          actualizado: new Date().toISOString(),
        }),
      );
    } catch {
      // ignorar si storage está bloqueado
    }
    aviso.value = `IDS 1.0 compilado y validado contra ids.xsd (${res.reglas} reglas). Guardado localmente para usar en 5.3, 5.5, 5.6 y 5.7.`;
  } catch (e) {
    errorCompilacion.value = e.message;
  } finally {
    compilando.value = false;
  }
}

function descargarIds() {
  if (!resultadoIds.value?.xml) return;
  const nombre = (resultadoIds.value.salida || "requisitos.ids").split("/").pop();
  const blob = new Blob([resultadoIds.value.xml], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <section class="lab-eir" aria-label="Compilador de PIR a EIR e IDS en Pyodide">
    <div class="panel barra-sup">
      <div>
        <h2>Compilador en vivo: PIR → EIR → IDS 1.0 (Pyodide)</h2>
        <p class="nota">
          Ejecuta el <strong>mismo código Python</strong> que la CLI (<code>validator/ids_builder.py</code> + <code>ifctester</code>) dentro de tu navegador para compilar el <code>.ids</code> y validarlo contra el esquema oficial <code>ids.xsd</code>.
        </p>
      </div>
      <div class="botones-plantilla">
        <button type="button" class="boton chico" :class="{ primario: plantilla === 'CSTM' }" @click="cargarPlantilla('CSTM')">
          Caso CS I-4 (CSTM)
        </button>
        <button type="button" class="boton chico" :class="{ primario: plantilla === 'LAB01' }" @click="cargarPlantilla('LAB01')">
          Ejemplo LAB01
        </button>
        <button v-if="hayPir51" type="button" class="boton chico" @click="importarPirDe51">
          Importar PIR de 5.1
        </button>
      </div>
    </div>

    <!-- Motor Pyodide -->
    <div v-if="estado !== 'listo'" class="panel motor-box">
      <div>
        <h3>Motor Python en el navegador</h3>
        <p class="nota">
          Enciende Pyodide para compilar tu matriz TOML con <code>validator.ids_builder</code> y validar el XML resultante contra el XSD oficial de buildingSMART IDS 1.0.
        </p>
        <button v-if="estado === 'apagado' || estado === 'error'" type="button" class="boton primario" @click="encender">
          {{ estado === "error" ? "Reintentar motor" : "Encender motor IDS (Pyodide)" }}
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

    <!-- Editor de requisitos EIR -->
    <div class="panel">
      <div class="cab-sec">
        <div>
          <h3>1. Requisitos de Intercambio (<code>[[requisito]]</code> · {{ requisitos.length }})</h3>
          <p class="nota">Cada regla EIR responde obligatoriamente a una PIR de 5.1 y define qué clase IFC y atributo/propiedad se exige.</p>
        </div>
        <button type="button" class="boton chico" @click="agregarRequisito">+ Agregar regla EIR</button>
      </div>

      <ol class="req-lista">
        <li v-for="(r, idx) in requisitos" :key="idx" class="req-card">
          <div class="req-top">
            <input v-model="r.id" class="mono id-in" aria-label="Código de regla" />
            <input v-model="r.nombre" class="nom-in" aria-label="Nombre de regla" />
            <select v-model="r.responde_a" aria-label="PIR a la que responde" class="pir-sel">
              <option v-for="n in necesidades" :key="n.id" :value="n.id">{{ n.id }}</option>
            </select>
            <button
              type="button"
              class="boton chico peligro"
              :disabled="requisitos.length <= 1"
              @click="eliminarRequisito(idx)"
            >
              Quitar
            </button>
          </div>

          <div class="req-grid">
            <label>
              <span>Clase(s) IFC (<code>aplica_a</code>, separadas por coma)</span>
              <input v-model="r.aplica_a" class="mono" placeholder="IFCSPACE" />
            </label>
            <label>
              <span>Tipo de exigencia</span>
              <select v-model="r.exige_tipo">
                <option value="atributo">Atributo IFC (Name, Elevation...)</option>
                <option value="propiedad">Propiedad en PropertySet (Pset_*)</option>
              </select>
            </label>
            <label v-if="r.exige_tipo === 'propiedad'">
              <span>PropertySet (<code>pset</code>)</span>
              <input v-model="r.exige_pset" class="mono" placeholder="Pset_WallCommon" />
            </label>
            <label>
              <span>Nombre del atributo o propiedad</span>
              <input v-model="r.exige_nombre" class="mono" placeholder="Name" />
            </label>
            <label v-if="r.exige_tipo === 'propiedad'">
              <span>Tipo de dato IFC (opcional)</span>
              <input v-model="r.exige_tipo_dato" class="mono" placeholder="IFCBOOLEAN" />
            </label>
            <label>
              <span>Patrón regex opcional (<code>xs:pattern</code>)</span>
              <input v-model="r.exige_patron" class="mono" placeholder="Ej. CSTM o MUR-[0-9]{3}" />
            </label>
            <label class="span-2">
              <span>Descripción e instrucciones para el proveedor</span>
              <input v-model="r.descripcion" />
            </label>
          </div>
        </li>
      </ol>

      <div class="compilar-barra">
        <button
          type="button"
          class="boton primario"
          :disabled="estado !== 'listo' || compilando"
          @click="compilarIds"
        >
          {{ compilando ? "Compilando y validando XSD…" : "Compilar .ids en vivo (Python)" }}
        </button>
        <span v-if="estado !== 'listo'" class="nota">Enciende el motor Pyodide arriba para compilar el XML IDS 1.0.</span>
        <span v-else-if="info" class="mono ver">ifctester {{ info.ifctester }}</span>
      </div>

      <p v-if="errorCompilacion" class="error pre-err" role="alert">{{ errorCompilacion }}</p>
      <p v-if="aviso" class="ok-msg" role="status" aria-live="polite">{{ aviso }}</p>
    </div>

    <!-- Salidas: TOML maestro + XML IDS compilado -->
    <div class="doble-salida">
      <section class="panel">
        <h3>2. Matriz maestra (TOML)</h3>
        <p class="nota">Fuente de verdad enviada a <code>validator.ids_builder.generar_ids_desde_toml()</code>.</p>
        <pre class="bloque-cod"><code>{{ tomlMaestro }}</code></pre>
      </section>

      <section class="panel">
        <div class="cab-sec">
          <div>
            <h3>3. Archivo <code>.ids</code> generado (IDS 1.0 XML)</h3>
            <p v-if="resultadoIds" class="nota">
              <span class="insignia clase-didactico">[VÁLIDO IDS 1.0 XSD]</span>
              {{ resultadoIds.reglas }} reglas · {{ resultadoIds.necesidades }} PIR trazadas
            </p>
            <p v-else class="nota">Pulsa "Compilar .ids en vivo" para generar y validar el XML contra <code>ids.xsd</code>.</p>
          </div>
          <button type="button" class="boton primario chico" :disabled="!resultadoIds" @click="descargarIds">
            Descargar .ids
          </button>
        </div>
        <pre v-if="resultadoIds" class="bloque-cod"><code>{{ resultadoIds.xml }}</code></pre>
        <div v-else class="vacio-xml">Aún no se ha compilado el archivo <code>.ids</code> en esta sesión.</div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.lab-eir { display: grid; gap: 1.25rem; }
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
.botones-plantilla { display: flex; flex-wrap: wrap; gap: 0.45rem; }

.motor-box { display: grid; grid-template-columns: 1fr auto; gap: 1.25rem; align-items: start; }
.motor-box .boton { margin-top: 0.7rem; }
.pasos { list-style: none; margin: 0; padding: 0; min-width: 14rem; font-size: 0.88rem; }
.pasos li { display: flex; align-items: center; gap: 0.55rem; padding: 0.25rem 0; color: var(--tinta-2); }
.pasos li.activo { color: var(--tinta); font-weight: 700; }
.pasos li.hecho { color: var(--ok); }
.punto { width: 0.75rem; height: 0.75rem; border-radius: 50%; border: 2px solid currentColor; flex: none; }
.pasos li.hecho .punto { background: currentColor; }
.tiempo { font-size: 0.78rem; padding-left: 1.3rem; }

.cab-sec { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; margin-bottom: 0.85rem; }
.req-lista { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.8rem; }
.req-card { border: 1px solid var(--linea); border-radius: 5px; padding: 0.85rem; background: var(--papel-claro); min-width: 0; }
.req-top { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.65rem; }
.id-in { width: 5.5rem; font-weight: 700; color: var(--azul); }
.nom-in { flex: 1 1 10rem; min-width: 0; font-weight: 600; }
.pir-sel { width: 6.5rem; }
.peligro { border-color: var(--mal); color: var(--mal); }

.req-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.65rem; }
.span-2 { grid-column: 1 / -1; }
label { display: flex; flex-direction: column; gap: 0.22rem; font-size: 0.8rem; font-weight: 600; color: var(--tinta-2); }
input, select {
  font: inherit;
  font-weight: 400;
  color: var(--tinta);
  background: white;
  border: 1px solid var(--linea);
  border-radius: 4px;
  padding: 0.38rem 0.5rem;
  width: 100%;
}

.compilar-barra { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 1rem; }
.ver { font-size: 0.78rem; color: var(--tinta-2); }
.error { color: var(--mal); font-weight: 600; font-size: 0.9rem; margin: 0.65rem 0 0; }
.pre-err { white-space: pre-wrap; background: var(--mal-fondo); padding: 0.65rem 0.8rem; border-radius: 4px; }
.ok-msg { color: var(--ok); font-weight: 600; font-size: 0.9rem; margin: 0.65rem 0 0; }

.doble-salida { display: grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; }
.bloque-cod {
  margin: 0.6rem 0 0;
  padding: 0.85rem;
  background: var(--papel-2);
  border: 1px solid var(--linea);
  border-radius: 4px;
  overflow-x: auto;
  max-height: 24rem;
  font-size: 0.78rem;
  line-height: 1.45;
}
.vacio-xml {
  margin-top: 0.75rem;
  padding: 1.5rem 1rem;
  border: 1px dashed var(--linea);
  border-radius: 4px;
  text-align: center;
  color: var(--tinta-2);
  font-size: 0.88rem;
}

@media (max-width: 820px) {
  .motor-box, .doble-salida { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .req-grid { grid-template-columns: 1fr; }
}
</style>
