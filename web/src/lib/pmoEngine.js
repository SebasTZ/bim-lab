import { DATA } from './pmoData.js';

export function initPmoDashboard() {
/* =====================================================================
   1. DATOS BASE (Excel PDP) + SUPUESTOS BIM EDITABLES
   ===================================================================== */
const CORTE = new Date(2026, 11, 12);
const P = DATA.proyectos;
const byCui = Object.fromEntries(P.map(p => [p.cui, p]));

const FASES = {
  estudios:   {n:1, nombre:'Estudios de Inversión', corto:'Estudios', etapas:['Preinversión','Transición (Preinv. a ET)'], gerente:'Gerencia de Estudios / UF'},
  expedientes:{n:2, nombre:'Expedientes Técnicos', corto:'Expedientes', etapas:['Expediente Técnico'], gerente:'Subgerencia de Estudios – GRI'},
  ejecucion:  {n:3, nombre:'Ejecución de Obra', corto:'Ejecución', etapas:['Ejecución de Obra'], gerente:'Subgerencia de Obras / Supervisión'},
  liquidacion:{n:4, nombre:'Liquidación de Obra', corto:'Liquidación', etapas:['Liquidación de Obra'], gerente:'Liquidaciones – GRI / Contabilidad'}
};
const faseDe = p => Object.keys(FASES).find(k => FASES[k].etapas.includes(p.etapa));

/* Parámetros globales (editables en Trazabilidad > Supuestos) */
const G_DEFAULT = {
  costoClash: 18500,      // S/ evitados por interferencia resuelta antes de obra
  redCola: 0.35,          // reducción esperada del tiempo en cola con CDE/BCF
  umbralAdic: 0.15,       // umbral referencial de adicionales sobre monto
  spiUmbral: 0.88, ppcUmbral: 0.75, sevUmbral: 15
};
const G = {...G_DEFAULT};

/* Supuestos por proyecto (no figuran en el Excel): monto, población, indicadores BIM */
const SUP_DEFAULT = {
 9900001:{monto:12.5, pob:1280,  tipo:'edificio',  madurez:1.0, eir:74, lod:'LOD 200', cierreBrecha:62, saneo:['Observado: acta comunal pendiente',40], lod200:72, cde:[14,6,3,1]},
 9900002:{monto:18.0, pob:3400,  tipo:'canal',     madurez:0.8, eir:58, lod:'LOD 200', cierreBrecha:48, saneo:['En trámite: acreditación hídrica ANA',55], lod200:58, cde:[19,4,2,0]},
 9900003:{monto:24.0, pob:18500, tipo:'salud',     madurez:1.4, eir:88, lod:'LOD 200', cierreBrecha:71, saneo:['Saneado (SUNARP inscrito)',100], lod200:88, cde:[9,8,6,2], desbloq:'Viabilidad: costos de equipamiento actualizados'},
 9900004:{monto:85.0, pob:42000, tipo:'carretera', madurez:1.1, eir:81, lod:'LOD 200', cierreBrecha:55, saneo:['Saneado; derecho de vía parcial',80], lod200:81, cde:[11,7,4,1]},
 9900005:{monto:32.0, pob:65000, tipo:'puente',    madurez:1.6, eir:79, lod:'LOD 350', comp3d:68, clash:[214,171,6], metrados:91, bcf:[18,21], cde:[22,12,7,2]},
 9900006:{monto:9.5,  pob:8500,  tipo:'turismo',   madurez:1.8, eir:94, lod:'LOD 350', comp3d:82, clash:[96,90,0],  metrados:95, bcf:[6,9],   cde:[10,9,8,3], desbloq:'Opinión SERNANP subsanada'},
 9900007:{monto:28.0, pob:6200,  tipo:'defensa',   madurez:1.3, eir:71, lod:'LOD 300', comp3d:61, clash:[158,112,4], metrados:87, bcf:[11,14], cde:[18,9,5,1]},
 9900008:{monto:145.0,pob:120000,tipo:'carretera', madurez:1.2, eir:76, lod:'LOD 400', clash:[64,51,3], ppc:[78,74,70,66,62,58,64,61], adic:0.118, av4d:0.66, cde:[31,18,22,6]},
 9900009:{monto:96.0, pob:760000,tipo:'salud',     madurez:1.9, eir:94, lod:'LOD 400', clash:[132,124,1], ppc:[82,79,76,73,71,77,74,72], adic:0.042, av4d:0.80, cde:[27,21,25,9]},
 9900010:{monto:54.0, pob:38000, tipo:'torre',     madurez:1.5, eir:89, lod:'LOD 400', clash:[22,22,0], ppc:[84,86,81,88,85,83,87,82], adic:0.015, av4d:0.92, cde:[12,10,18,7], desbloq:'Pase de fibra liberado por mesa de diálogo'},
 9900011:{monto:22.0, pob:15000, tipo:'carretera', madurez:0.6, eir:41, lod:'LOD 500', asbuilt:35, cobie:20, saldo:0.88, f09:'No registrado', cde:[6,3,2,4]},
 9900012:{monto:2.8,  pob:4800,  tipo:'losa',      madurez:0.9, eir:63, lod:'LOD 500', asbuilt:70, cobie:55, saldo:0.056, f09:'En revisión UEI', cde:[4,4,5,3]}
};
const SUP = JSON.parse(JSON.stringify(SUP_DEFAULT));

/* Registro de riesgos BIM (analizado a partir de la Matriz 4 – bitácora narrativa) */
const RISK_DEFAULT = {
 9900001:{r:'Nueva directiva comunal desconoce la cesión del terreno y pide compensación', p:4,i:4, exp:0.6, cat:'Legal / social',
   mit:'Saneamiento GIS-BIM: polígono georreferenciado del predio y acta con coordenadas UTM firmada en asamblea', resp:'Jefe de UF – GRDS + Procuraduría Pública Regional',
   dec:'Autorizar negociación de compensación o terreno alternativo', ops:['A) Convenio de compensación con la comunidad (S/ 0.12 M) vía Procuraduría','B) Evaluar terreno municipal alternativo y reformular localización'], tipoD:'Legal'},
 9900002:{r:'Cotas de captación inconsistentes: riesgo de reformular el planteamiento técnico', p:5,i:4, exp:1.8, cat:'Técnico',
   mit:'Levantamiento topográfico con dron + modelo digital de terreno federado con el diseño hidráulico', resp:'Jefe de UF – GRDE',
   dec:'Aplicar penalidad y exigir reemplazo del especialista hidráulico', ops:['A) Requerir reemplazo del especialista en 5 días y nuevo levantamiento a cargo del consultor','B) Resolver contrato y reconvocar con TDR que exija entregables BIM LOD 200'], tipoD:'Administrativo'},
 9900003:{r:'Falso verde: se incorporó banco de sangre sin actualizar PMF ni presupuesto', p:4,i:3, exp:2.4, cat:'Alcance',
   mit:'Control de cambios en el CDE: toda modificación de alcance requiere ficha de cambio aprobada y actualización del EIR', resp:'Jefe de UF – GRDS / DIRESA',
   dec:'Decidir si el banco de sangre entra en este PI o en uno nuevo', ops:['A) Retirar el ambiente y declarar viabilidad con el alcance original','B) Actualizar PMF y presupuesto antes de la declaración de viabilidad (+30 días)'], tipoD:'Presupuestal'},
 9900004:{r:'Precios de insumos asfálticos con más de 14 meses de antigüedad', p:4,i:3, exp:6.8, cat:'Costo',
   mit:'Actualización paramétrica 5D de partidas de asfalto enlazada a índices INEI', resp:'Subgerente de Estudios – GRI',
   dec:'Asignar costista y aprobar TDR del expediente', ops:['A) Destacar un ingeniero de costos de Obras por 30 días','B) Contratar servicio de costos por terceros (orden de servicio)'], tipoD:'Administrativo'},
 9900005:{r:'Consultor anuncia resolución de contrato por demora en absolver interferencias eléctricas', p:4,i:5, exp:3.2, cat:'Contractual',
   mit:'Clash detection con redes eléctricas existentes y absolución de consultas vía BCF con SLA de 5 días', resp:'Subgerente de Estudios – GRI',
   dec:'Absolver consultas pendientes y coordinar con Electrocentro', ops:['A) Mesa técnica con la concesionaria eléctrica en 72 h y absolución formal','B) Ampliación de plazo al consultor sin gastos generales'], tipoD:'Legal'},
 9900006:{r:'Plazo contractual del consultor vence sin iniciar el estudio de impacto vial', p:4,i:3, exp:0.5, cat:'Plazo',
   mit:'Ruta crítica 4D con hitos de permisos (SERNANP, Cultura) visibles en el cronograma federado', resp:'Coordinador de Estudios – GRDE',
   dec:'Aprobar ampliación o adenda del estudio vial', ops:['A) Adenda de 30 días con entregable vial priorizado','B) Ejecutar el estudio vial con personal de la entidad'], tipoD:'Administrativo'},
 9900007:{r:'Erosión de 80 m de ribera deja desactualizada la topografía del expediente', p:5,i:4, exp:4.2, cat:'Técnico',
   mit:'Actualización con LiDAR/dron y modelo hidráulico federado; certificación presupuestal por etapas', resp:'Subgerente de Estudios – GRI / GRPPAT',
   dec:'Emitir certificación presupuestal para actualizar el expediente', ops:['A) CCP inmediata por S/ 0.35 M para actualización topográfica y de costos','B) Declarar situación de emergencia por peligro inminente (ruta normativa)'], tipoD:'Presupuestal'},
 9900008:{r:'Frente paralizado: conflicto con sindicato y falta de explosivos (permiso SUCAMEC)', p:5,i:5, exp:14.5, cat:'Ejecución',
   mit:'Last Planner: análisis de restricciones a 6 semanas y replanificación 4D de frentes alternos', resp:'Subgerente de Obras – GRI / Supervisión',
   dec:'Habilitar frentes alternos y gestionar permisos', ops:['A) Mesa de diálogo laboral con la Gerencia de Trabajo y priorizar frente km 14–16','B) Exigir al contratista plan de recuperación con penalidad diferida'], tipoD:'Administrativo'},
 9900009:{r:'Equipos biomédicos sin acometida trifásica: vencimiento de garantías sin pruebas', p:4,i:4, exp:7.7, cat:'Interfaz MEP',
   mit:'Compatibilización 3D MEP–equipamiento y protocolo de pruebas en vacío en el modelo 4D', resp:'Subgerente de Obras – GRI / DIRESA',
   dec:'Aprobar adicional eléctrico o adelantar subestación', ops:['A) Prestación adicional para acometida trifásica estabilizada (≈2% del monto)','B) Solicitar al proveedor extensión de garantía por almacenamiento'], tipoD:'Presupuestal'},
 9900010:{r:'Falso verde: reubicación verbal de 2 nodos fuera del expediente', p:3,i:3, exp:1.1, cat:'Alcance',
   mit:'Formalizar el cambio mediante ficha de cambio en el CDE y evaluación de impacto en costo y plazo', resp:'Coordinador de Obras – GRDE',
   dec:'Formalizar o rechazar el cambio de ubicación', ops:['A) Tramitar modificación con informe técnico y deductivo vinculado','B) Mantener ubicación del expediente y comunicar al municipio'], tipoD:'Administrativo'},
 9900011:{r:'OCI solicita informe y no se ubican 3 facturas originales de supervisión', p:4,i:4, exp:0.9, cat:'Control',
   mit:'Expediente digital de liquidación en el CDE con trazabilidad de comprobantes y conciliación SIAF', resp:'Responsable de Liquidaciones – GRI / Jefe de Contabilidad',
   dec:'Conformar comisión de conciliación contable', ops:['A) Comisión mixta Contabilidad–UEI con plazo de 15 días','B) Solicitar copias certificadas a SUNAT y al supervisor'], tipoD:'Administrativo'},
 9900012:{r:'Contratista inhabilitado sin levantar observaciones de recepción', p:5,i:3, exp:0.15, cat:'Contractual',
   mit:'Ejecutar garantía de fiel cumplimiento y registrar el estado as-built en el modelo LOD 500', resp:'Responsable de Liquidaciones – GRI',
   dec:'Ejecutar garantías y levantar observaciones por administración directa', ops:['A) Ejecutar carta fianza y subsanar con personal de la entidad','B) Liquidar de oficio con las observaciones valorizadas'], tipoD:'Legal'}
};
const RISK = JSON.parse(JSON.stringify(RISK_DEFAULT));

const RESP = {
 'UF - GRDS':'Jefe de UF – Gerencia Regional de Desarrollo Social', 'UF - GRDE':'Jefe de UF – Gerencia Regional de Desarrollo Económico',
 'UF / GRI':'Subgerente de Estudios – GRI', 'GRI - Estudios':'Subgerente de Estudios – GRI', 'GRDE - Estudios':'Coordinador de Estudios – GRDE',
 'GRI - Obras':'Subgerente de Obras – GRI', 'GRDE - Obras':'Coordinador de Obras – GRDE', 'GRI - Liquidac.':'Responsable de Liquidaciones – GRI'
};
const AREA = o => o.startsWith('UF') ? 'UF' : /Obras/.test(o) ? 'Obras' : 'UEI';

/* =====================================================================
   2. CÁLCULOS DERIVADOS
   ===================================================================== */
function derive(){
  P.forEach(p => {
    const s = SUP[p.cui], r = RISK[p.cui];
    p.fase = faseDe(p);
    p.spi = p.plazoPlan / p.plazoReal;
    p.cpi = p.financiero > 0 ? p.fisico / p.financiero : null;
    p.sev = r.p * r.i;
    p.monto = s.monto; p.pob = s.pob;
    const hiddenScope = /sin haber actualizado|accede verbalmente/.test(p.bitacora);
    p.semCalc = (p.spi < 0.75 || p.sev >= 20) ? 'Rojo' : (p.spi < G.spiUmbral || p.sev >= 12 || hiddenScope) ? 'Amarillo' : 'Verde';
    p.falsoVerde = p.semaforo === 'Verde' && (p.semCalc !== 'Verde' || hiddenScope);
    p.diasRecup = Math.round(p.tCola * G.redCola);
    const c = s.clash || [0,0,0];
    p.ahorroClash = c[1] * G.costoClash / 1e6;
    p.respCargo = RESP[p.organo] || p.organo;
  });
}

function addBusinessDays(d, n){ const x = new Date(d); let k = 0; while(k < n){ x.setDate(x.getDate()+1); const w = x.getDay(); if(w && w !== 6) k++; } return x; }
function alerts(){
  const out = [];
  P.forEach(p => {
    const s = SUP[p.cui], r = RISK[p.cui];
    if(p.spi < G.spiUmbral){
      const dias = p.spi < 0.6 ? 5 : 10;
      out.push({cui:p.cui, nivel:'rojo', regla:'SPI', ord: 3 - p.spi,
        ttl:`SPI(t) = ${f2(p.spi)} (< ${f2(G.spiUmbral)}) · ${p.desviacion} días de desviación`,
        causa:`${p.hito}: retenido en ${p.unidadRetiene} (${p.tCola} días en cola)`,
        dias, limite:addBusinessDays(CORTE, dias), resp:p.respCargo, co:p.unidadRetiene, exp:r.exp * (1 - p.spi)});
    }
    if(s.ppc){
      const k = s.ppc.findIndex((v,i) => i > 0 && v < G.ppcUmbral*100 && s.ppc[i-1] < G.ppcUmbral*100);
      if(k > 0){
        out.push({cui:p.cui, nivel:'rojo', regla:'PPC', ord: 2.5,
          ttl:`PPC semanal < ${f0(G.ppcUmbral*100)}% dos semanas seguidas (S${k}: ${s.ppc[k-1]}%, S${k+1}: ${s.ppc[k]}%; última ${s.ppc.at(-1)}%)`,
          causa:'Compromisos del Last Planner incumplidos: restricciones no levantadas en el Lookahead',
          dias:7, limite:addBusinessDays(CORTE, 5), resp:'Residente de Obra + Supervisor (Last Planner)', co:p.respCargo, exp:r.exp*0.25});
      }
    }
    if(p.sev >= G.sevUmbral){
      const dias = p.sev >= 20 ? 3 : 7;
      out.push({cui:p.cui, nivel:'rojo', regla:'Riesgo', ord: p.sev/8,
        ttl:`Riesgo BIM severidad ${p.sev} (P${r.p}×I${r.i} ≥ ${G.sevUmbral}): ${r.r}`,
        causa:`Mitigación BIM: ${r.mit}`, dias, limite:addBusinessDays(CORTE, dias), resp:r.resp, co:p.unidadRetiene, exp:r.exp});
    }
    if(p.falsoVerde){
      out.push({cui:p.cui, nivel:'amb', regla:'Falso verde', ord:1,
        ttl:'Semáforo reportado Verde con señal débil de cambio de alcance no formalizado',
        causa:p.bitacora.split('Semana 3:')[1].trim(), dias:10, limite:addBusinessDays(CORTE,10), resp:p.respCargo, co:'PMO-EGP', exp:r.exp*0.3});
    }
  });
  return out.sort((a,b) => b.ord - a.ord);
}

/* =====================================================================
   3. UTILIDADES
   ===================================================================== */
const $ = s => document.querySelector(s);
const f0 = n => Math.round(n).toLocaleString('es-PE');
const f1 = n => n.toLocaleString('es-PE',{minimumFractionDigits:1,maximumFractionDigits:1});
const f2 = n => n == null ? '—' : n.toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const pc = (n,d=0) => (n*100).toLocaleString('es-PE',{minimumFractionDigits:d,maximumFractionDigits:d}) + '%';
const sm = n => 'S/ ' + (n >= 1 ? f2(n) + ' M' : f0(n*1000) + ' mil');
const fd = d => d.toLocaleDateString('es-PE',{day:'2-digit',month:'2-digit',year:'numeric'});
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const short = (s,n=46) => s.length > n ? s.slice(0,n-1) + '…' : s;
const SEMC = {Verde:'var(--good)', Amarillo:'var(--warn)', Rojo:'var(--crit)'};
const SEMHEX = {Verde:'#0aac23', Amarillo:'#fbb315', Rojo:'#dc3c3d'};
const SEMICON = {Verde:'●', Amarillo:'▲', Rojo:'■'};
const chip = s => `<span class="chip ${s.toLowerCase()}"><span class="ic">${SEMICON[s]}</span>${s}</span>`;
const spiStatus = v => v >= G.spiUmbral ? 'Verde' : v >= 0.75 ? 'Amarillo' : 'Rojo';
const sum = (a, f) => a.reduce((s,x) => s + f(x), 0);
const avg = (a, f) => a.length ? sum(a,f)/a.length : 0;
const SIM = '<span class="tag-sim">SUPUESTO</span>', XLS = '<span class="tag-xls">PDP</span>';
function meter(v, max, color, target){ return `<div class="bar-meter"><i style="width:${Math.min(100,v/max*100)}%;background:${color}"></i>${target!=null?`<b style="left:${Math.min(100,target/max*100)}%"></b>`:''}</div>`; }

/* Tooltip */
const tip = $('#tip');
function showTip(e, html){ tip.innerHTML = html; tip.style.opacity = 1; moveTip(e); }
function moveTip(e){ const w = tip.offsetWidth, h = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14; if(x + w > innerWidth - 8) x = e.clientX - w - 14; if(y + h > innerHeight - 8) y = e.clientY - h - 14; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px'; }
function hideTip(){ tip.style.opacity = 0; }
function bindTips(root){
  root.querySelectorAll('[data-tip]').forEach(n => {
    n.addEventListener('mouseenter', e => showTip(e, n.dataset.tip));
    n.addEventListener('mousemove', moveTip);
    n.addEventListener('mouseleave', hideTip);
  });
}
const tAttr = s => `data-tip="${esc(s)}"`;

/* =====================================================================
   4. GRÁFICOS SVG (sin dependencias)
   ===================================================================== */
// Barras horizontales: items [{label, value, color, tip, txt, target}]
function barsH(items, o = {}){
  const W = o.w || 560, rowH = o.rowH || 26, lw = o.lw || 190, rm = o.rm || 74;
  const mt = o.target != null ? 18 : 4, H = mt + items.length * rowH + 22;
  const max = o.max || Math.max(...items.map(i => Math.max(i.value, i.target || 0))) * 1.1 || 1;
  const x0 = lw, x1 = W - rm;
  const X = v => x0 + (x1 - x0) * Math.max(0, Math.min(max, v)) / max;
  let g = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">`;
  const ticks = o.ticks || 4;
  for(let k=0;k<=ticks;k++){ const v = max*k/ticks, x = X(v); g += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${H-18}" stroke="#ececec"/><text class="ax" x="${x}" y="${H-4}" text-anchor="middle">${o.fmt ? o.fmt(v) : f0(v)}</text>`; }
  items.forEach((it, i) => {
    const y = mt + i*rowH + 4, h = rowH - 9;
    g += `<text x="${lw-8}" y="${y+h/2+4}" text-anchor="end" font-size="11.5" fill="#333">${esc(short(it.label, o.lchars || 30))}</text>`;
    g += `<rect x="${x0}" y="${y-2}" width="${W - x0}" height="${h+4}" fill="transparent" ${tAttr(it.tip || it.label)}/>`;
    const w = it.value > 0 ? Math.max(2, X(it.value) - x0) : 0;
    if(w > 0) g += `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="4" fill="${it.color || 'var(--s1)'}" pointer-events="none"/>`;
    if(it.target != null){ const tx = X(it.target); g += `<line x1="${tx}" x2="${tx}" y1="${y-2}" y2="${y+h+2}" stroke="#191919" stroke-width="2" pointer-events="none"/>`; }
    const labelX = it.target != null ? Math.max(x0 + w + 6, X(it.target) + 6) : x0 + w + 6;
    g += `<text x="${Math.min(labelX, W - 4)}" y="${y+h/2+4}" font-size="11.2" fill="#191919" pointer-events="none">${it.txt ?? (o.fmt ? o.fmt(it.value) : f0(it.value))}</text>`;
  });
  if(o.target != null){ const x = X(o.target), anchor = x > W - 95 ? 'end' : 'start', dx = anchor === 'end' ? -4 : 4;
    g += `<line x1="${x}" x2="${x}" y1="${mt-2}" y2="${H-18}" stroke="#191919" stroke-dasharray="4 3" stroke-width="1.5"/><text x="${x+dx}" y="12" text-anchor="${anchor}" font-size="10.5" fill="#191919">${o.targetLbl || 'Meta'}</text>`; }
  return g + '</svg>';
}
// Barras apiladas horizontales (2 series)
function stackH(items, names, colors, o = {}){
  const W = o.w || 560, rowH = 26, lw = o.lw || 190, H = items.length * rowH + 22;
  const max = Math.max(...items.map(i => i.a + i.b)) * 1.08 || 1, x0 = lw, x1 = W - (o.rm || 125);
  const X = v => (x1 - x0) * v / max;
  let g = `<div class="lg">${names.map((n,k)=>`<span><i style="background:${colors[k]}"></i>${n}</span>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let k=0;k<=4;k++){ const v = max*k/4, x = x0 + X(v); g += `<line x1="${x}" x2="${x}" y1="0" y2="${H-18}" stroke="#ececec"/><text class="ax" x="${x}" y="${H-4}" text-anchor="middle">${f0(v)}</text>`; }
  items.forEach((it,i) => {
    const y = i*rowH + 4, h = rowH - 9, wa = X(it.a), wb = X(it.b);
    g += `<text x="${lw-8}" y="${y+h/2+4}" text-anchor="end" font-size="11.5" fill="#333">${esc(short(it.label,30))}</text>`;
    g += `<g ${tAttr(it.tip)}><rect x="${x0}" y="${y}" width="${Math.max(1,wa-1)}" height="${h}" rx="3" fill="${colors[0]}"/><rect x="${x0+wa+1}" y="${y}" width="${Math.max(1,wb-1)}" height="${h}" rx="3" fill="${colors[1]}"/></g>`;
    g += `<text x="${x0+wa+wb+6}" y="${y+h/2+4}" font-size="11.2">${it.txt}</text>`;
  });
  return g + '</svg>';
}
// Líneas con crosshair: series [{name,color,pts:[[x,y]],dash}]
let lineSeq = 0;
function lines(series, o = {}){
  const id = 'ln' + (++lineSeq), W = o.w || 560, H = o.h || 240, m = {l:44, r:18, t:14, b:30};
  const xs = series.flatMap(s => s.pts.map(p => p[0])), xmax = o.xmax ?? Math.max(...xs), xmin = o.xmin ?? Math.min(...xs);
  const ymax = o.ymax ?? Math.max(...series.flatMap(s => s.pts.map(p => p[1]))) * 1.1, ymin = o.ymin ?? 0;
  const X = x => m.l + (W - m.l - m.r) * (x - xmin) / Math.max(1e-9, xmax - xmin);
  const Y = y => H - m.b - (H - m.t - m.b) * (y - ymin) / Math.max(1e-9, ymax - ymin);
  let g = `<div class="lg">${series.map(s=>`<span><i class="ln" style="background:${s.color}"></i>${s.name}</span>`).join('')}${o.extraLg||''}</div><svg id="${id}" viewBox="0 0 ${W} ${H}" width="100%">`;
  for(let k=0;k<=4;k++){ const v = ymin + (ymax-ymin)*k/4, y = Y(v); g += `<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="#ececec"/><text class="ax" x="${m.l-6}" y="${y+4}" text-anchor="end">${o.yfmt?o.yfmt(v):f0(v)}</text>`; }
  const xt = o.xticks || 6;
  for(let k=0;k<=xt;k++){ const v = xmin + (xmax-xmin)*k/xt; g += `<text class="ax" x="${X(v)}" y="${H-10}" text-anchor="middle">${o.xfmt?o.xfmt(v):f0(v)}</text>`; }
  g += `<line x1="${m.l}" x2="${W-m.r}" y1="${Y(ymin)}" y2="${Y(ymin)}" stroke="#c2c2c2"/>`;
  (o.vlines||[]).forEach((v,vi) => {
    const vx = X(v.x), anchor = vx > W - 96 ? 'end' : 'start', dx = anchor === 'end' ? -5 : 5;
    g += `<line x1="${vx}" x2="${vx}" y1="${m.t}" y2="${H-m.b}" stroke="${v.color||'#191919'}" stroke-dasharray="4 3"/><text x="${vx+dx}" y="${m.t+10+vi*13}" text-anchor="${anchor}" font-size="10.5" fill="${v.color||'#191919'}" font-weight="600">${v.label}</text>`;
  });
  (o.hlines||[]).forEach(v => { g += `<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v.y)}" y2="${Y(v.y)}" stroke="${v.color||'#191919'}" stroke-dasharray="4 3"/><text x="${W-m.r-2}" y="${Y(v.y)-4}" font-size="10.5" text-anchor="end">${v.label}</text>`; });
  series.forEach(s => { g += `<path d="${s.pts.map((p,i)=>(i?'L':'M')+X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`;
    if(s.end){ const p = s.pts.at(-1); g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>`; } });
  g += `<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${H-m.b}" stroke="#191919" stroke-width="1" opacity="0"/><rect x="${m.l}" y="${m.t}" width="${W-m.l-m.r}" height="${H-m.t-m.b}" fill="transparent" class="hit"/></svg>`;
  setTimeout(() => {
    const svg = document.getElementById(id); if(!svg) return;
    const hit = svg.querySelector('.hit'), xh = svg.querySelector('.xh');
    hit.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect(), vx = (e.clientX - r.left) * W / r.width;
      const xv = xmin + (vx - m.l) / (W - m.l - m.r) * (xmax - xmin);
      xh.setAttribute('x1', vx); xh.setAttribute('x2', vx); xh.setAttribute('opacity', .35);
      const rows = series.map(s => { let best = null; s.pts.forEach(p => { if(best == null || Math.abs(p[0]-xv) < Math.abs(best[0]-xv)) best = p; });
        return best && Math.abs(best[0]-xv) <= (xmax-xmin)/(o.snap||12) ? `<span style="color:${s.color}">■</span> ${s.name}: <b>${o.yfmt?o.yfmt(best[1]):f1(best[1])}</b>` : null; }).filter(Boolean);
      showTip(e, `<b>${o.xfmt?o.xfmt(xv):f0(xv)}</b><br>${rows.join('<br>') || 'Sin dato'}`);
    });
    hit.addEventListener('mouseleave', () => { xh.setAttribute('opacity', 0); hideTip(); });
  }, 0);
  return g;
}
// Columnas (PPC semanal) con umbral
function columns(vals, o = {}){
  const W = o.w || 360, H = o.h || 170, m = {l:30,r:8,t:16,b:24}, n = vals.length, bw = (W-m.l-m.r)/n;
  const Y = v => H - m.b - (H-m.t-m.b) * v / 100;
  let g = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  [0,25,50,75,100].forEach(v => g += `<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ececec"/><text class="ax" x="${m.l-4}" y="${Y(v)+4}" text-anchor="end">${v}</text>`);
  vals.forEach((v,i) => { const x = m.l + i*bw + 4, ok = v >= o.umbral; g += `<g ${tAttr(`Semana ${i+1}: PPC ${v}% ${ok?'(cumple)':'(bajo umbral)'}`)}><rect x="${x}" y="${Y(v)}" width="${bw-8}" height="${Y(0)-Y(v)}" rx="4" fill="${ok?'var(--s1)':'var(--crit)'}"/></g><text x="${x+(bw-8)/2}" y="${Y(v)-3}" text-anchor="middle" font-size="10.5">${v}</text><text class="ax" x="${x+(bw-8)/2}" y="${H-8}" text-anchor="middle">S${i+1}</text>`; });
  g += `<line x1="${m.l}" x2="${W-m.r}" y1="${Y(o.umbral)}" y2="${Y(o.umbral)}" stroke="#191919" stroke-dasharray="4 3" stroke-width="1.5"/>`;
  return g + '</svg>';
}
// Anillo de porcentaje
function ring(v, color, lbl){
  const r = 34, c = 2*Math.PI*r;
  return `<svg viewBox="0 0 90 90" width="90" height="90"><circle cx="45" cy="45" r="${r}" fill="none" stroke="#edf0f4" stroke-width="9"/><circle cx="45" cy="45" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c*v} ${c}" transform="rotate(-90 45 45)"/><text x="45" y="49" text-anchor="middle" font-size="17" font-weight="700">${Math.round(v*100)}%</text></svg>${lbl?`<div class="psub" style="text-align:center">${lbl}</div>`:''}`;
}

/* =====================================================================
   5. CABECERA, MONITOR DE VALOR PÚBLICO, PESTAÑAS
   ===================================================================== */
let ALERTS = [];
const TABS = [
  ['cartera','Cartera general'], ['estudios','Estudios de Inversión',1], ['expedientes','Expedientes Técnicos',2],
  ['ejecucion','Ejecución de Obra',3], ['liquidacion','Liquidación de Obra',4], ['despliegue','Despliegue PMO-BIM',5],
  ['riesgos','Riesgos, Monte Carlo y ROI'], ['difusion','Flyers e infografías'], ['documentos','Reportes de Alta Dirección'], ['trazabilidad','Trazabilidad y supuestos']
];
function renderTabs(){
  $('#tabs').innerHTML = TABS.map(([k,n,num]) => `<button class="tab" role="tab" aria-selected="false" data-v="${k}">${num?`<span class="n">${num}</span>`:''}${n}</button>`).join('');
  $('#tabs').querySelectorAll('.tab').forEach(b => b.onclick = () => go(b.dataset.v));
}
function go(v){
  document.querySelectorAll('.tab').forEach(b => {
    const on = b.dataset.v === v;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    if(on) b.scrollIntoView({block:'nearest', inline:'nearest'});
  });
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  try { history.replaceState(null, '', '#' + v); } catch {}
}

function portfolio(list = P){
  const M = sum(list, p => p.monto);
  return {
    n: list.length, monto: M,
    spi: M ? sum(list, p => p.spi * p.monto) / M : 0,
    cpi: sum(list, p => p.financiero * p.monto) ? sum(list, p => p.fisico * p.monto) / sum(list, p => p.financiero * p.monto) : 0,
    fis: M ? sum(list, p => p.fisico * p.monto) / M : 0, fin: M ? sum(list, p => p.financiero * p.monto) / M : 0,
    madurez: avg(list, p => SUP[p.cui].madurez),
    ahorro: sum(list, p => p.ahorroClash), resueltas: sum(list, p => (SUP[p.cui].clash||[0,0])[1]),
    pobDesb: sum(list.filter(p => SUP[p.cui].desbloq), p => p.pob), pob: sum(list, p => p.pob),
    pobRojo: sum(list.filter(p => p.semCalc === 'Rojo'), p => p.pob),
    dias: sum(list, p => p.diasRecup), cola: sum(list, p => p.tCola), desv: sum(list, p => p.desviacion)
  };
}

function renderHeader(){
  const ct = $('#corteTxt'); if(ct) ct.textContent = 'Corte de información: ' + fd(CORTE);
  const al = ALERTS.filter(a => a.nivel === 'rojo').length;
  $('#syncbar').innerHTML = SOURCES.map(s => `<span class="src" ${tAttr(`${s.nombre}<br>Última sincronización: ${fdt(s.ts)}<br>${s.desc}`)}><span class="dot" style="background:${s.ok?'var(--good)':'var(--warn)'}"></span>${s.corto} · ${fdt(s.ts)}</span>`).join('') +
    `<span class="seal" id="sealTop" ${tAttr('Sello de integridad SHA-256 del conjunto de datos del tablero')}>SHA-256 ${HASH ? HASH.slice(0,16) : '…'}</span>
     <a class="btn-off" href="/trabajos/Juan_Trujillo_PMO_GOREHCO_2026.html" download="Juan_Trujillo_PMO_GOREHCO_2026.html">⇩ HTML offline</a><button class="btn-alert" id="openAlerts">Centro de Alertas Tempranas <span class="badge">${al}</span></button>`;
  $('#openAlerts').onclick = openDrawer;
  bindTips($('#syncbar'));
}

function renderMonitor(){
  const k = portfolio();
  const nBajo = P.filter(p => p.spi < G.spiUmbral).length;
  $('#monitor').innerHTML = `
  <div class="mon-title"><h2>Monitor de Valor Público e Impacto Social BIM</h2><span>Traduce SPI, CPI y madurez BIM en beneficios para la ciudadanía de Huánuco · cartera de ${k.n} inversiones (S/ ${f1(k.monto)} M ${SIM})</span></div>
  <div class="mon-item"><div class="lbl">SPI(t) de la cartera (ponderado)</div><div class="val" style="color:${SEMC[spiStatus(k.spi)]}">${f2(k.spi)}</div><div class="sub">${nBajo} de ${k.n} proyectos bajo ${f2(G.spiUmbral)} ${XLS}</div><div class="tr">La ciudadanía espera en promedio <b>${f0(k.desv/k.n)} días</b> más de lo programado por cada servicio.</div></div>
  <div class="mon-item"><div class="lbl">CPI de la cartera (VG / CR)</div><div class="val">${f2(k.cpi)}</div><div class="sub">Físico ${pc(k.fis)} · Financiero ${pc(k.fin)} ${XLS}</div><div class="tr">Por cada S/ 1 devengado se obtiene <b>S/ ${f2(k.cpi)}</b> de avance físico verificado.</div></div>
  <div class="mon-item"><div class="lbl">Madurez BIM institucional</div><div class="val">${f1(k.madurez)} <span style="font-size:15px;color:var(--ink3)">/ 3</span></div><div class="sub">Escala ISO 19650 (0 = sin BIM, 3 = federado) ${SIM}</div><div class="tr">${k.madurez < 1.5 ? 'Etapa de adopción: el modelo aún no gobierna todas las decisiones.' : 'Uso colaborativo en marcha.'}</div></div>
  <div class="mon-item hero"><div class="lbl">Ahorro proyectado por Clash Detection</div><div class="val">${sm(k.ahorro)}</div><div class="sub">${f0(k.resueltas)} interferencias resueltas antes de obra × S/ ${f0(G.costoClash)} ${SIM}</div><div class="tr">Equivale al <b>${pc(k.ahorro/k.monto,1)}</b> de la inversión de la cartera, recursos que no se pierden en adicionales.</div></div>
  <div class="mon-item"><div class="lbl">Población beneficiada por proyectos desbloqueados</div><div class="val">${f0(k.pobDesb)}</div><div class="sub">habitantes · ${P.filter(p=>SUP[p.cui].desbloq).length} proyectos con restricción levantada ${SIM}</div><div class="tr"><b>${f0(k.pobRojo)}</b> habitantes dependen de proyectos hoy en rojo.</div></div>
  <div class="mon-item"><div class="lbl">Reducción de días de paralización</div><div class="val" style="color:var(--good-t)">−${f0(k.dias)} días</div><div class="sub">${pc(G.redCola)} de ${f0(k.cola)} días en cola administrativa (Matriz 3) ${XLS}</div><div class="tr">Con CDE + BCF, las consultas dejan de esperar en bandejas físicas.</div></div>`;
}

/* =====================================================================
   6. CARTERA GENERAL (KPIs, mapa geo-inversión, matriz maestra)
   ===================================================================== */
let sortKey = null, sortDir = 1, selProv = null, mmSem = 'todos', mmQuery = '';
function renderCartera(){
  const v = $('#v-cartera'), K = DATA.kpis;
  const nRep = s => P.filter(p => p.semaforo === s).length, nCal = s => P.filter(p => p.semCalc === s).length;
  const kpiTiles = K.map(k => {
    const isPct = k.valor < 1.01 && k.meta < 1.01, menor = /Saturación|Retrabajo|Bloqueo/.test(k.nombre);
    const ok = menor ? k.valor <= k.meta : k.valor >= k.meta, max = Math.max(k.valor, k.meta) * 1.25;
    const fmt = x => isPct ? pc(x,1) : f2(x);
    return `<div class="stat" ${tAttr(`<b>${k.nombre}</b><br>${k.formula}<br>${k.diagnostico}`)}><div class="lbl">${k.nombre} ${XLS}</div><div class="val" style="color:${ok?'var(--good-t)':'var(--crit-t)'}">${fmt(k.valor)}</div><div class="sub">Meta PMO: ${fmt(k.meta)} · ${menor?'menor es mejor':'mayor es mejor'}</div>${meter(k.valor,max,ok?'var(--good)':'var(--crit)',k.meta)}<div class="note" style="margin-top:6px">${k.diagnostico}</div></div>`;
  }).join('');
  v.innerHTML = `
  <div class="sec-head"><h2>Cartera general de inversiones</h2><p>Vista consolidada de las 12 inversiones Invierte.pe. Los semáforos <b>calculados</b> aplican las reglas del Centro de Alertas sobre SPI(t) y severidad de riesgo; se contrastan con el semáforo <b>reportado</b> para detectar falsos verdes.</p>
   <div class="acts"><button class="btn pri" onclick="printCartera()">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button><button class="btn" onclick="csv(P,'cartera_gorehco')">⇩ CSV</button></div></div>
  <div class="grid g5" style="margin-bottom:16px">${kpiTiles}</div>
  <div class="grid g-map" style="margin-bottom:16px">
    <div class="card"><h3>Mapa de Geo-Inversión BIM · 11 provincias de Huánuco</h3><p class="hint">Color de provincia = inversión en cartera ${SIM}. Clic en una provincia para ver su detalle territorial; clic en un punto para abrir la ficha y el visor 3D.</p><div id="mapBox"></div></div>
    <div class="grid" style="align-content:start">
      <div class="card"><h3>Semáforo reportado vs. calculado</h3><p class="hint">Reportado = Matriz 1 ${XLS}; calculado = reglas SPI(t) y severidad.</p>
        <table class="t"><tr><th></th><th class="num">Reportado</th><th class="num">Calculado</th></tr>${['Verde','Amarillo','Rojo'].map(s=>`<tr><td>${chip(s)}</td><td class="num">${nRep(s)}</td><td class="num"><b>${nCal(s)}</b></td></tr>`).join('')}</table>
        <div class="note">Falsos verdes detectados en la bitácora: ${P.filter(p=>p.falsoVerde).map(p=>`<b>${short(p.nombre,42)}</b>`).join(' · ') || 'ninguno'}</div></div>
      <div class="card"><h3>Inversión por provincia</h3><p class="hint">S/ millones ${SIM} · n.º de proyectos (3 provincias sin cartera activa)</p><div id="provBars"></div></div>
    </div>
  </div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="card"><h3>Desviación de plazo por proyecto (días)</h3><p class="hint">Plazo real − planificado ${XLS}. Color = semáforo calculado.</p>${barsH(P.slice().sort((a,b)=>b.desviacion-a.desviacion).map(p=>({label:p.nombre,value:p.desviacion,color:SEMC[p.semCalc],tip:`<b>${p.nombre}</b><br>Planificado ${p.plazoPlan} d · Real ${p.plazoReal} d<br>SPI(t) ${f2(p.spi)} · ${p.semCalc}`})),{lchars:28,lw:200,rm:52})}</div>
    <div class="card"><h3>Tiempo activo vs. tiempo en cola (días)</h3><p class="hint">Subproceso crítico por proyecto (Matriz 3) ${XLS}. La cola es el desperdicio que BIM + CDE ataca.</p>${stackH(P.slice().sort((a,b)=>b.ciclo-a.ciclo).map(p=>({label:p.nombre,a:p.tActivo,b:p.tCola,txt:pc(p.eficiencia)+' efic.',tip:`<b>${p.subproceso}</b><br>Retiene: ${p.unidadRetiene}<br>Activo ${p.tActivo} d · Cola ${p.tCola} d<br>Eficiencia de flujo ${pc(p.eficiencia,1)}`})),['Tiempo activo','Tiempo en cola / espera'],['var(--s1)','var(--s2)'],{rm:82})}</div>
  </div>
  <div class="card"><h3>Matriz maestra de la cartera</h3><p class="hint">Clic en una fila para abrir la ficha del proyecto. Clic en el encabezado para ordenar.</p>
    <div class="filter-bar">
      <input type="search" id="mmSearch" placeholder="Buscar por CUI, proyecto o provincia…" value="${esc(mmQuery)}">
      ${['todos','Rojo','Amarillo','Verde'].map(s=>`<button class="btn sm ${mmSem===s?'pri':''}" data-ms="${s}">${s==='todos'?'Todos ('+P.length+')':s+' ('+nCal(s)+')'}</button>`).join('')}
      ${selProv?`<span class="chip azul">Provincia: ${esc(selProv)} <button style="border:0;background:none;cursor:pointer;color:inherit;font-weight:700" id="clearProvMm">×</button></span>`:''}
    </div>
    <div class="tbl-wrap" id="mmTable"></div></div>`;
  renderMap(); renderMM(); renderProvBars();
  $('#mmSearch').oninput = e => { mmQuery = e.target.value; renderMM(); };
  v.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { mmSem = b.dataset.ms; renderCartera(); });
  if($('#clearProvMm')) $('#clearProvMm').onclick = () => { selProv = null; renderCartera(); };
  bindTips(v);
}
function renderProvBars(){
  const rows = DATA.provincias.map(pr => { const l = P.filter(p => p.provincia === pr.nombre); return {label:pr.nombre, value:sum(l,p=>p.monto), n:l.length}; }).sort((a,b)=>b.value-a.value);
  $('#provBars').innerHTML = barsH(rows.map(r => ({label:r.label, value:r.value, txt: r.value ? `${f1(r.value)} · ${r.n} proy.` : 'sin cartera', color: r.value ? 'var(--s1)' : '#cfd6df', tip:`<b>${r.label}</b><br>S/ ${f1(r.value)} M · ${r.n} proyecto(s)`})), {lw:102, rm:102, rowH:22, fmt:v=>f0(v), w:440});
  bindTips($('#provBars'));
}
const SEQ = ['#eef1f5','#b6d5f8','#84b9f3','#519ced','#257de0','#1b64be','#0e3d7e'];
function renderMap(){
  const {w,h} = DATA.mapa, inv = {};
  DATA.provincias.forEach(pr => inv[pr.nombre] = sum(P.filter(p=>p.provincia===pr.nombre), p=>p.monto));
  const breaks = [0, 10, 30, 60, 100, 150, 1e9];
  const col = v => v <= 0 ? SEQ[0] : SEQ[breaks.findIndex((b,i) => v > b && v <= breaks[i+1]) + 1] || SEQ[6];
  // Pequeño desplazamiento visual solo para evitar solape exacto de pines muy cercanos
  const pinXY = p => p.cui === 9900001 ? [p.xy[0]+3, p.xy[1]-3] : p.cui === 9900006 ? [p.xy[0]-3, p.xy[1]+3] : p.xy;
  let g = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-height:520px">`;
  DATA.provincias.forEach(pr => { const n = P.filter(p=>p.provincia===pr.nombre).length;
    g += `<path class="prov ${selProv===pr.nombre?'sel':''}" data-prov="${pr.nombre}" d="${pr.d}" fill="${col(inv[pr.nombre])}" ${tAttr(`<b>Provincia ${pr.nombre}</b><br>Inversión en cartera: S/ ${f1(inv[pr.nombre])} M<br>${n} proyecto(s) · ${f0(pr.ha)} ha<br><i>Clic para inspeccionar</i>`)}/>`; });
  DATA.provincias.forEach(pr => g += `<text class="maplbl" x="${pr.c[0]}" y="${pr.c[1]}" text-anchor="middle">${pr.nombre}</text>`);
  P.forEach(p => { const [x,y] = pinXY(p), c = SEMHEX[p.semCalc], dim = selProv && p.provincia !== selProv;
    g += `<g class="pin" data-cui="${p.cui}" opacity="${dim?0.3:1}" ${tAttr(`<b>${p.nombre}</b><br>CUI ${p.cui} · ${p.provincia}<br>${p.etapa}<br>SPI(t) ${f2(p.spi)} · Semáforo calculado: ${p.semCalc}<br>Madurez BIM ${f1(SUP[p.cui].madurez)}/3 · ${SUP[p.cui].lod}<br><i>Clic: ficha + visor 3D</i>`)}>
      <circle cx="${x}" cy="${y}" r="13" fill="${c}" opacity=".22"/><circle class="core" cx="${x}" cy="${y}" r="7.5" fill="${c}" stroke="#fff" stroke-width="2"/>
      <text x="${x}" y="${y+3.2}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${p.semCalc==='Amarillo'?'#0b0b0b':'#fff'}" pointer-events="none">${FASES[p.fase].n}</text></g>`; });
  g += '</svg>';
  const lg = `<div class="lg" style="margin-top:8px"><span>Inversión S/ M:</span>${['0','≤10','≤30','≤60','≤100','≤150','>150'].map((t,i)=>`<span><i style="background:${SEQ[i]};border:1px solid #d5dbe3"></i>${t}</span>`).join('')}</div>
   <div class="lg"><span>Proyecto (número = fase):</span>${['Verde','Amarillo','Rojo'].map(s=>`<span><i style="background:${SEMHEX[s]};border-radius:50%"></i>${s}</span>`).join('')}<span>1 Estudios · 2 Expedientes · 3 Ejecución · 4 Liquidación</span></div>`;
  let panel = '';
  if(selProv){
    const L = P.filter(p => p.provincia === selProv), pr = DATA.provincias.find(x => x.nombre === selProv);
    panel = `<div class="prov-panel"><h4><span>Provincia de ${esc(selProv)} · ${L.length} proyecto(s) · S/ ${f1(sum(L,p=>p.monto))} M · ${f0(pr.ha)} ha</span><button class="btn sm" id="closeProv">Mostrar todas</button></h4>
      ${L.length ? L.map(p=>`<div style="display:flex;align-items:center;gap:8px;padding:4px 0;border-top:1px solid var(--grid);flex-wrap:wrap">${chip(p.semCalc)} <b>${esc(short(p.nombre,58))}</b> <span class="psub">(${p.etapa} · SPI ${f2(p.spi)})</span><button class="btn sm" style="margin-left:auto" onclick="openProject(${p.cui})">Ficha + Visor 3D</button></div>`).join('')
      : '<div class="psub">Sin inversiones activas en esta cartera de 12 CUI. Oportunidad de priorización territorial en el próximo PMI.</div>'}</div>`;
  }
  $('#mapBox').innerHTML = g + lg + panel;
  $('#mapBox').querySelectorAll('.pin').forEach(n => n.onclick = e => { e.stopPropagation(); openProject(+n.dataset.cui); });
  $('#mapBox').querySelectorAll('.prov').forEach(n => n.onclick = () => { selProv = selProv === n.dataset.prov ? null : n.dataset.prov; renderCartera(); });
  if($('#closeProv')) $('#closeProv').onclick = () => { selProv = null; renderCartera(); };
  bindTips($('#mapBox'));
}
function renderMM(){
  const cols = [['cui','CUI'],['nombre','Proyecto'],['etapa','Etapa'],['semaforo','Sem. reportado'],['semCalc','Sem. calculado'],['spi','SPI(t)'],['cpi','CPI'],['fisico','Físico'],['financiero','Financ.'],['desviacion','Desv. (d)'],['monto','Monto S/ M'],['pob','Población']];
  const q = mmQuery.trim().toLowerCase();
  let L = P.filter(p => (!selProv || p.provincia === selProv) && (mmSem === 'todos' || p.semCalc === mmSem) && (!q || String(p.cui).includes(q) || p.nombre.toLowerCase().includes(q) || p.provincia.toLowerCase().includes(q) || p.organo.toLowerCase().includes(q)));
  if(sortKey) L.sort((a,b) => (a[sortKey] > b[sortKey] ? 1 : -1) * sortDir);
  const nAl = cui => ALERTS.filter(a => a.cui === cui).length;
  $('#mmTable').innerHTML = `<table class="t"><thead><tr>${cols.map(([k,n])=>`<th class="sort ${['spi','cpi','fisico','financiero','desviacion','monto','pob'].includes(k)?'num':''}" data-k="${k}">${n}${sortKey===k?(sortDir>0?' ▲':' ▼'):''}</th>`).join('')}<th class="num">Alertas</th></tr></thead><tbody>
  ${L.length ? L.map(p=>`<tr class="click" data-cui="${p.cui}"><td class="num">${p.cui}</td><td><div class="pname">${esc(p.nombre)}</div><div class="psub">${p.provincia} · ${p.organo}</div></td><td>${p.etapa}</td><td>${chip(p.semaforo)}</td><td>${chip(p.semCalc)}${p.falsoVerde?' <span class="chip rojo">Falso verde</span>':''}</td>
  <td class="num" style="color:${SEMC[spiStatus(p.spi)]};font-weight:650">${f2(p.spi)}</td><td class="num">${f2(p.cpi)}</td><td class="num">${pc(p.fisico)}</td><td class="num">${pc(p.financiero)}</td><td class="num">${p.desviacion}</td><td class="num">${f1(p.monto)}</td><td class="num">${f0(p.pob)}</td><td class="num">${nAl(p.cui)}</td></tr>`).join('') : '<tr><td colspan="13" class="note">Sin proyectos que coincidan con el filtro aplicado.</td></tr>'}</tbody></table>
  <div class="note">SPI(t) = plazo planificado / plazo real transcurrido. CPI = avance físico / avance financiero (VG/CR con presupuesto normalizado); en estudios un CPI alto indica subejecución financiera, no eficiencia. Monto y población: ${SIM}</div>`;
  $('#mmTable').querySelectorAll('th.sort').forEach(th => th.onclick = () => { const k = th.dataset.k; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; renderMM(); });
  $('#mmTable').querySelectorAll('tr.click').forEach(tr => tr.onclick = () => openProject(+tr.dataset.cui));
}

/* =====================================================================
   7. SUB-TABLEROS POR FASE INVIERTE.PE
   ===================================================================== */
function sCurve(p){
  const s = SUP[p.cui], S = u => { u = Math.max(0, Math.min(1, u)); const f = x => 1/(1+Math.exp(-8*(x-.5))); return (f(u)-f(0))/(f(1)-f(0)); };
  const end = Math.max(p.plazoPlan, p.plazoReal) * 1.05, step = end / 30;
  const plan = [], ev = [], ac = [], d4 = [];
  for(let t = 0; t <= end + 1e-6; t += step){ plan.push([t, 100*S(t/p.plazoPlan)]); if(t <= p.plazoReal + 1e-6){ ev.push([t, 100*p.fisico*S(t/p.plazoReal)]); ac.push([t, 100*p.financiero*S(t/p.plazoReal)]); d4.push([t, 100*(s.av4d ?? p.fisico)*S(t/p.plazoReal)]); } }
  [ev,ac,d4].forEach(a => { if(a.at(-1)[0] < p.plazoReal) a.push([p.plazoReal, a === ev ? 100*p.fisico : a === ac ? 100*p.financiero : 100*(s.av4d ?? p.fisico)]); });
  return lines([{name:'Valor planificado (VP)',color:'#7a7a7a',pts:plan,dash:true},{name:'Valor ganado (VG)',color:'var(--s1)',pts:ev,end:true},{name:'Costo real (CR)',color:'var(--s2)',pts:ac,end:true},{name:'Avance modelo 4D',color:'var(--s3)',pts:d4,end:true}],
    {ymax:100, yfmt:v=>f0(v)+'%', xfmt:v=>'día '+f0(v), vlines:[{x:p.plazoPlan,label:'Plazo plan.'},{x:p.plazoReal,label:'Corte',color:'var(--crit)'}], h:230, snap:20});
}
function faseHead(k, desc){
  const F = FASES[k];
  return `<div class="sec-head"><h2>${F.n}. ${F.nombre}</h2><p>${desc}</p><div class="acts"><button class="btn pri" onclick="printFase('${k}')">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button><button class="btn" onclick="csv(P.filter(p=>p.fase==='${k}'),'fase_${k}')">⇩ CSV</button></div></div>`;
}
function faseAlerts(k){
  const A = ALERTS.filter(a => byCui[a.cui].fase === k);
  return `<div class="card"><h3>Alertas tempranas de la fase (${A.length})</h3><p class="hint">Reglas: SPI(t) &lt; ${f2(G.spiUmbral)}, PPC &lt; ${f0(G.ppcUmbral*100)}% dos semanas seguidas, severidad ≥ ${G.sevUmbral}.</p>${A.length ? A.map(alertHTML).join('') : '<p class="note">Sin alertas.</p>'}</div>`;
}
function stat(lbl, val, sub, color){ return `<div class="stat"><div class="lbl">${lbl}</div><div class="val" ${color?`style="color:${color}"`:''}>${val}</div><div class="sub">${sub||''}</div></div>`; }
function faseMetrics(k){
  const L = P.filter(p => p.fase === k), S = L.map(p => SUP[p.cui]), k2 = portfolio(L);
  if(k === 'estudios') return {L, stats:[
    stat(`Nivel de cierre de brechas ${SIM}`, pc(avg(S,s=>s.cierreBrecha)/100), 'contribución promedio al indicador de brecha del PMI'),
    stat(`Saneamiento físico-legal GIS-BIM ${SIM}`, `${S.filter(s=>s.saneo[1]===100).length}/${L.length}`, `predios saneados · avance medio ${f0(avg(S,s=>s.saneo[1]))}%`),
    stat(`Calidad de preinversión LOD 200 ${SIM}`, pc(avg(S,s=>s.lod200)/100), 'cumplimiento de checklist LOD 200 · meta 85%', avg(S,s=>s.lod200) >= 85 ? 'var(--good-t)' : 'var(--crit-t)'),
    stat(`SPI(t) de la fase ${XLS}`, f2(k2.spi), `${L.filter(p=>p.spi<G.spiUmbral).length} proyectos bajo umbral`, SEMC[spiStatus(k2.spi)]),
    stat(`Tasa de retrabajo ${XLS}`, pc(avg(L,p=>p.retrabajo)), 'entregables observados (Matriz 5)')]};
  if(k === 'expedientes'){ const det = sum(S,s=>s.clash[0]), res = sum(S,s=>s.clash[1]); return {L, stats:[
    stat(`Índice de compatibilización 3D ${SIM}`, pc(avg(S,s=>s.comp3d)/100), 'especialidades federadas sin conflicto · meta 90%', 'var(--crit-t)'),
    stat(`Colisiones resueltas antes de licitar ${SIM}`, `${f0(res)} / ${f0(det)}`, `${pc(res/det)} resueltas · ${sum(S,s=>s.clash[2])} críticas abiertas`),
    stat(`Precisión de metrados 5D ${SIM}`, pc(avg(S,s=>s.metrados)/100), 'metrado del modelo vs. revisión manual · meta 95%'),
    stat(`Consultas BCF abiertas ${SIM}`, f0(sum(S,s=>s.bcf[0])), `absolución media ${f0(avg(S,s=>s.bcf[1]))} días · SLA 5 días`, 'var(--crit-t)'),
    stat(`Ahorro por interferencias evitadas ${SIM}`, sm(k2.ahorro), 'antes del proceso de selección', 'var(--good-t)')]};}
  if(k === 'ejecucion') return {L, stats:[
    stat(`SPI(t) / CPI de la fase ${XLS}`, `${f2(k2.spi)} / ${f2(k2.cpi)}`, 'ponderado por monto', SEMC[spiStatus(k2.spi)]),
    stat(`PPC semanal Lean (última semana) ${SIM}`, pc(avg(S,s=>s.ppc.at(-1))/100), `umbral ${f0(G.ppcUmbral*100)}% · Last Planner System`, avg(S,s=>s.ppc.at(-1)) >= G.ppcUmbral*100 ? 'var(--good-t)' : 'var(--crit-t)'),
    stat(`Control de adicionales ${SIM}`, pc(sum(L,p=>SUP[p.cui].adic*p.monto)/k2.monto,1), `del monto contratado · umbral referencial ${pc(G.umbralAdic)}`),
    stat(`Avance 4D vs. físico ${SIM}`, `${pc(avg(S,s=>s.av4d))} / ${pc(avg(L,p=>p.fisico))}`, 'modelo vinculado al cronograma vs. valorizado'),
    stat(`Interferencias en obra resueltas ${SIM}`, `${f0(sum(S,s=>s.clash[1]))}/${f0(sum(S,s=>s.clash[0]))}`, 'coordinación 3D en campo')]};
  return {L, stats:[
    stat(`Entrega de modelos As-Built LOD 500 ${SIM}`, pc(avg(S,s=>s.asbuilt)/100), 'modelo conforme a obra entregado y validado', 'var(--crit-t)'),
    stat(`Cumplimiento COBie / AIR ${SIM}`, pc(avg(S,s=>s.cobie)/100), 'parámetros de activos para operación y mantenimiento'),
    stat(`Brecha financiera por cerrar ${SIM}`, sm(sum(S,s=>s.saldo)), 'saldo no conciliado SIAF vs. Invierte.pe'),
    stat(`Cierre en Invierte.pe (Formato 09) ${SIM}`, `0 / ${L.length}`, 'inversiones con registro de cierre', 'var(--crit-t)'),
    stat(`Tiempo bloqueado ${XLS}`, f0(sum(L,p=>p.bloqueado)) + ' días', `eficiencia de flujo ${pc(avg(L,p=>p.eficiencia))}`, 'var(--crit-t)')]};
}
function renderFase(k){
  const {L, stats} = faseMetrics(k), v = $('#v-' + k);
  const DESC = {
    estudios:'Preinversión y transición a expediente técnico: cierre de brechas, saneamiento físico-legal con GIS-BIM y calidad de la ficha/perfil a nivel LOD 200.',
    expedientes:'Compatibilización 3D de especialidades, colisiones resueltas antes de licitar y precisión de metrados 5D: aquí se evita la mayor parte de los adicionales futuros.',
    ejecucion:'Curva S integrada (valor ganado vs. avance 4D), PPC semanal del Last Planner System y control de prestaciones adicionales.',
    liquidacion:'Entrega de modelos As-Built LOD 500, parámetros COBie/AIR para operación y cierre de brechas financieras en Invierte.pe.'
  };
  let body = '';
  if(k === 'estudios'){
    body = `<div class="grid g2" style="margin-bottom:16px"><div class="card"><h3>Calidad de preinversión LOD 200 por proyecto</h3><p class="hint">Checklist de nivel de desarrollo: emplazamiento, volumetría, áreas y costos paramétricos ${SIM}</p>${barsH(L.map(p=>({label:p.nombre,value:SUP[p.cui].lod200,txt:SUP[p.cui].lod200+'%',color:SUP[p.cui].lod200>=85?'var(--s1)':'var(--s2)',tip:`<b>${p.nombre}</b><br>LOD 200: ${SUP[p.cui].lod200}%`})),{max:100,target:85,targetLbl:'meta 85%',fmt:v=>f0(v)+'%',rm:58})}</div>
      <div class="card"><h3>Eficiencia de flujo y retrabajo</h3><p class="hint">Matriz 5 ${XLS}</p>${barsH(L.map(p=>({label:p.nombre,value:p.eficiencia*100,txt:`${pc(p.eficiencia)} · retrab. ${pc(p.retrabajo)}`,color:'var(--s1)',tip:`${p.estadoFlujo}<br>Lead ${p.leadTime} d · Cycle ${p.cycleTime} d`})),{max:100,target:45,targetLbl:'meta 45%',fmt:v=>f0(v)+'%',rm:140})}</div></div>
    <div class="card" style="margin-bottom:16px"><h3>Detalle por proyecto</h3><div class="tbl-wrap"><table class="t"><thead><tr><th>Proyecto</th><th>Cierre de brecha</th><th>Saneamiento físico-legal (GIS-BIM)</th><th>LOD 200</th><th class="num">SPI(t)</th><th>Hito atrasado</th><th></th></tr></thead><tbody>
    ${L.map(p=>{const s=SUP[p.cui];return `<tr><td><div class="pname">${esc(p.nombre)}</div><div class="psub">CUI ${p.cui} · ${p.provincia} · ${p.etapa}</div></td><td style="min-width:120px">${s.cierreBrecha}%${meter(s.cierreBrecha,100,'var(--s1)')}</td><td style="min-width:200px">${s.saneo[0]}${meter(s.saneo[1],100,s.saneo[1]===100?'var(--good)':'var(--warn)')}</td><td style="min-width:110px">${s.lod200}%${meter(s.lod200,100,s.lod200>=85?'var(--good)':'var(--serious)',85)}</td><td class="num" style="color:${SEMC[spiStatus(p.spi)]};font-weight:650">${f2(p.spi)}</td><td>${p.hito}<div class="psub">${p.diasRetraso} días</div></td><td><button class="btn sm" onclick="openProject(${p.cui})">Ficha</button></td></tr>`;}).join('')}</tbody></table></div></div>`;
  } else if(k === 'expedientes'){
    body = `<div class="grid g2" style="margin-bottom:16px"><div class="card"><h3>Colisiones 3D: resueltas vs. pendientes</h3><p class="hint">Clash detection entre especialidades del modelo federado ${SIM}</p>${stackH(L.map(p=>{const c=SUP[p.cui].clash;return {label:p.nombre,a:c[1],b:c[0]-c[1],txt:`${c[2]} críticas`,tip:`<b>${p.nombre}</b><br>Detectadas ${c[0]} · Resueltas ${c[1]} · Pendientes ${c[0]-c[1]}<br>Críticas abiertas: ${c[2]}`};}),['Resueltas antes de licitar','Pendientes'],['var(--s1)','var(--s2)'],{rm:84})}</div>
      <div class="card"><h3>Índice de compatibilización 3D y precisión de metrados 5D</h3><p class="hint">${SIM}</p>${L.map(p=>{const s=SUP[p.cui];return `<div style="margin-bottom:10px"><div class="pname" style="font-size:12.5px">${esc(short(p.nombre,60))}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:12px"><div>Compatibilización ${s.comp3d}%${meter(s.comp3d,100,s.comp3d>=90?'var(--good)':'var(--serious)',90)}</div><div>Metrados 5D ${s.metrados}%${meter(s.metrados,100,s.metrados>=95?'var(--good)':'var(--warn)',95)}</div></div></div>`;}).join('')}<div class="note">Marca negra = meta (90% compatibilización, 95% metrados).</div></div></div>
    <div class="card" style="margin-bottom:16px"><h3>Detalle por proyecto</h3><div class="tbl-wrap"><table class="t"><thead><tr><th>Proyecto</th><th>LOD</th><th class="num">Clash det.</th><th class="num">Resueltas</th><th class="num">Críticas abiertas</th><th class="num">BCF abiertas</th><th class="num">Días absolución</th><th class="num">SPI(t)</th><th>Cuello de botella</th><th></th></tr></thead><tbody>
    ${L.map(p=>{const s=SUP[p.cui];return `<tr><td><div class="pname">${esc(p.nombre)}</div><div class="psub">CUI ${p.cui} · ${p.provincia}</div></td><td>${s.lod}</td><td class="num">${s.clash[0]}</td><td class="num">${s.clash[1]}</td><td class="num" style="color:${s.clash[2]?'var(--crit-t)':'var(--good-t)'};font-weight:650">${s.clash[2]}</td><td class="num">${s.bcf[0]}</td><td class="num" style="color:${s.bcf[1]>5?'var(--crit-t)':'inherit'}">${s.bcf[1]}</td><td class="num" style="color:${SEMC[spiStatus(p.spi)]};font-weight:650">${f2(p.spi)}</td><td>${p.subproceso}<div class="psub">${p.unidadRetiene} · ${p.tCola} d en cola</div></td><td><button class="btn sm" onclick="openProject(${p.cui})">Ficha</button></td></tr>`;}).join('')}</tbody></table></div></div>`;
  } else if(k === 'ejecucion'){
    body = L.map(p => { const s = SUP[p.cui]; return `<div class="card" style="margin-bottom:16px"><div style="display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><h3>${esc(p.nombre)}</h3><p class="hint">CUI ${p.cui} · ${p.provincia} · ${p.organo} · Semáforo calculado ${chip(p.semCalc)}</p></div><div style="margin-left:auto;display:flex;gap:6px"><button class="btn sm" onclick="printProject(${p.cui})">⎙ Ficha ejecutiva</button><button class="btn sm" onclick="openProject(${p.cui})">Ver modelo 3D</button></div></div>
      <div class="grid" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,.8fr)">
       <div><b style="font-size:12.5px">Curva S integrada: valor ganado vs. avance 4D</b> ${SIM}<div class="psub">Curvas reconstruidas a partir del avance al corte (físico ${pc(p.fisico)}, financiero ${pc(p.financiero)} ${XLS})</div>${sCurve(p)}</div>
       <div><b style="font-size:12.5px">PPC semanal Lean (Last Planner)</b> ${SIM}${columns(s.ppc,{umbral:G.ppcUmbral*100})}<div class="psub">Línea punteada = umbral ${f0(G.ppcUmbral*100)}%; barras rojas = semanas bajo el umbral.</div></div>
       <div><b style="font-size:12.5px">Control de adicionales</b> ${SIM}<div class="big" style="margin-top:8px;color:${s.adic>G.umbralAdic*0.66?'var(--crit-t)':'var(--ink)'}">${pc(s.adic,1)}</div><div class="psub">${sm(s.adic*p.monto)} sobre ${sm(p.monto)}</div>${meter(s.adic,G.umbralAdic*1.2,s.adic>G.umbralAdic*0.66?'var(--crit)':'var(--s1)',G.umbralAdic)}<div class="psub" style="margin-top:4px">Marca = umbral referencial ${pc(G.umbralAdic)}</div>
        <dl class="kv" style="margin-top:12px"><dt>SPI(t)</dt><dd style="color:${SEMC[spiStatus(p.spi)]}">${f2(p.spi)}</dd><dt>CPI</dt><dd>${f2(p.cpi)}</dd><dt>Avance 4D</dt><dd>${pc(s.av4d)}</dd><dt>Desviación</dt><dd>${p.desviacion} días</dd></dl></div>
      </div></div>`; }).join('');
  } else {
    body = `<div class="grid g2" style="margin-bottom:16px">${L.map(p=>{const s=SUP[p.cui];return `<div class="card"><div style="display:flex;gap:10px"><div><h3>${esc(p.nombre)}</h3><p class="hint">CUI ${p.cui} · ${p.provincia} · ${chip(p.semCalc)}</p></div><div style="margin-left:auto"><button class="btn sm" onclick="printProject(${p.cui})">⎙ Ficha</button></div></div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center"><div>${ring(s.asbuilt/100, s.asbuilt>=80?'var(--good)':'var(--serious)','As-Built LOD 500')}</div><div>${ring(s.cobie/100, s.cobie>=80?'var(--good)':'var(--serious)','COBie / AIR')}</div>
      <dl class="kv" style="flex:1;min-width:220px"><dt>Saldo por conciliar</dt><dd>${sm(s.saldo)} ${SIM}</dd><dt>Formato 09 Invierte.pe</dt><dd>${s.f09}</dd><dt>Hito atrasado</dt><dd>${p.hito} (${p.diasRetraso} d)</dd><dt>Retiene</dt><dd>${p.unidadRetiene}</dd><dt>Cola / activo</dt><dd>${p.tCola} / ${p.tActivo} días</dd></dl></div>
      <div class="quote" style="margin-top:10px">${esc(p.justificacion)}</div></div>`;}).join('')}</div>`;
  }
  v.innerHTML = faseHead(k, DESC[k]) + `<div class="grid g5" style="margin-bottom:16px">${stats.join('')}</div>` + body + faseAlerts(k);
  bindAlerts(v); bindTips(v);
}

/* =====================================================================
   8. CENTRO DE ALERTAS TEMPRANAS (bandeja lateral)
   ===================================================================== */
function alertHTML(a){
  const p = byCui[a.cui];
  return `<div class="alert ${a.nivel==='amb'?'amb':''}" data-cui="${a.cui}"><div class="h">${a.nivel==='rojo'?chip('Rojo'):chip('Amarillo')}<span class="chip gris">${a.regla}</span><span>CUI ${a.cui}</span><span style="margin-left:auto">${FASES[p.fase].corto}</span></div>
   <div class="ttl">${esc(short(p.nombre,70))}</div><div style="font-size:12.5px;margin-bottom:5px">${esc(a.ttl)}</div>
   <div class="meta"><span>Plazo máx.</span><b>${a.dias} días hábiles → ${fd(a.limite)}</b><span>Responsable</span><b>${esc(a.resp)}</b><span>Co-responsable</span><span>${esc(a.co)}</span><span>Exposición</span><span>${sm(a.exp)} ${SIM}</span></div></div>`;
}
function bindAlerts(root){ root.querySelectorAll('.alert').forEach(n => n.onclick = () => { closeDrawer(); openProject(+n.dataset.cui); }); }
let alertFilter = 'todas';
function renderDrawer(){
  const L = ALERTS.filter(a => alertFilter === 'todas' || a.regla === alertFilter);
  const cnt = r => ALERTS.filter(a => a.regla === r).length;
  $('#drawer').innerHTML = `<header><button class="x" onclick="closeDrawer()" aria-label="Cerrar alertas">×</button><h3>Centro de Alertas Tempranas Predictivas</h3><p>${ALERTS.filter(a=>a.nivel==='rojo').length} alertas rojas · ${ALERTS.filter(a=>a.nivel==='amb').length} señales débiles · corte ${fd(CORTE)}</p></header>
   <div class="rules"><b>Reglas de negocio:</b> rojo si <code>SPI(t) &lt; ${f2(G.spiUmbral)}</code> · <code>PPC &lt; ${f0(G.ppcUmbral*100)}%</code> dos semanas seguidas · <code>severidad riesgo BIM ≥ ${G.sevUmbral}</code>. Plazo de intervención: severidad ≥20 → 3 días hábiles; ≥15 → 7; SPI &lt; 0.60 → 5; resto → 10; PPC → antes del próximo Lookahead.</div>
   <div class="filters">${['todas','SPI','PPC','Riesgo','Falso verde'].map(f=>`<button class="btn sm ${alertFilter===f?'pri':''}" data-f="${f}">${f==='todas'?'Todas ('+ALERTS.length+')':f+' ('+cnt(f)+')'}</button>`).join('')}<button class="btn sm" onclick="printAlerts()">⎙ Imprimir</button></div>
   <div class="list">${L.map(alertHTML).join('')}</div>`;
  $('#drawer').querySelectorAll('[data-f]').forEach(b => b.onclick = () => { alertFilter = b.dataset.f; renderDrawer(); });
  bindAlerts($('#drawer'));
}
function openDrawer(){ renderDrawer(); $('#drawer').classList.add('on'); $('#scrim').classList.add('on'); }
function closeDrawer(){ $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on'); }

/* =====================================================================
   9. MODAL DE PROYECTO (con visor 3D)
   ===================================================================== */
function openProject(cui){
  const p = byCui[cui], s = SUP[cui], r = RISK[cui], A = ALERTS.filter(a => a.cui === cui);
  const extra = p.fase === 'expedientes' ? `<dt>Compatibilización 3D</dt><dd>${s.comp3d}%</dd><dt>Clash det./res./críticas</dt><dd>${s.clash.join(' / ')}</dd><dt>Metrados 5D</dt><dd>${s.metrados}%</dd>`
    : p.fase === 'ejecucion' ? `<dt>PPC última semana</dt><dd>${s.ppc.at(-1)}%</dd><dt>Adicionales</dt><dd>${pc(s.adic,1)} del monto</dd><dt>Avance 4D</dt><dd>${pc(s.av4d)}</dd>`
    : p.fase === 'liquidacion' ? `<dt>As-Built LOD 500</dt><dd>${s.asbuilt}%</dd><dt>COBie / AIR</dt><dd>${s.cobie}%</dd><dt>Saldo por conciliar</dt><dd>${sm(s.saldo)}</dd>`
    : `<dt>Cierre de brecha</dt><dd>${s.cierreBrecha}%</dd><dt>Saneamiento</dt><dd>${s.saneo[0]}</dd><dt>Calidad LOD 200</dt><dd>${s.lod200}%</dd>`;
  $('#modalBox').innerHTML = `<div class="mh"><div><div class="psub">CUI ${p.cui} · ${p.provincia} · ${p.organo} · ${p.etapa}</div><h3>${esc(p.nombre)}</h3><div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">Reportado ${chip(p.semaforo)} Calculado ${chip(p.semCalc)} ${p.falsoVerde?'<span class="chip rojo">Falso verde</span>':''}</div></div>
   <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn pri" onclick="printProject(${cui})">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button><button class="btn" onclick="closeModal();go('difusion');setFlyer(${cui})">Flyer</button><button class="btn" onclick="closeModal();go('documentos');setDoc(${cui})">Brief</button><button class="x" onclick="closeModal()" aria-label="Cerrar ficha">×</button></div></div>
   <div class="mb"><div class="grid" style="grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)">
    <div><div class="v3d"><canvas id="cv3d"></canvas><div class="ov">Visor ligero 3D · modelo federado esquemático (${s.lod}) · arrastra para orbitar, rueda para zoom${s.clash && s.clash[2] ? ` · <b style="color:var(--crit-t)">${s.clash[2]} interferencias críticas</b>` : ''}</div><div class="ctl"><button class="btn sm" id="v3dPlay">Recorrido ▶</button><button class="btn sm" id="v3dTop">Planta</button><button class="btn sm" id="v3dReset">Isométrica</button><button class="btn sm" id="v3dSnap">⇩ Captura PNG</button></div></div>
      <div class="note">Representación esquemática por tipología (${s.tipo}) en espera del IFC publicado en el CDE; los marcadores rojos ubican interferencias críticas abiertas. ${SIM}</div>
      <div class="grid g4" style="margin-top:10px">${stat('SPI(t)',f2(p.spi),'',SEMC[spiStatus(p.spi)])}${stat('CPI',f2(p.cpi))}${stat('Físico / Financ.',`${pc(p.fisico)} / ${pc(p.financiero)}`)}${stat('Desviación',p.desviacion+' d','plan '+p.plazoPlan+' · real '+p.plazoReal)}</div></div>
    <div><dl class="kv"><dt>Monto ${SIM}</dt><dd>${sm(p.monto)}</dd><dt>Población ${SIM}</dt><dd>${f0(p.pob)} hab.</dd><dt>Madurez BIM</dt><dd>${f1(s.madurez)} / 3 · EIR ${s.eir}%</dd>${extra}<dt>Flujo Lean</dt><dd>${p.estadoFlujo} · WIP ${p.wip} · retrabajo ${pc(p.retrabajo)}</dd><dt>Cuello de botella</dt><dd>${p.subproceso} (${p.unidadRetiene}): ${p.tCola} d en cola</dd></dl>
     <h3 style="margin:12px 0 4px;font-size:13px">Justificación del retraso (Matriz 2)</h3><div class="quote">${esc(p.justificacion)}</div>
     <h3 style="margin:12px 0 4px;font-size:13px">Bitácora de las últimas 3 semanas (Matriz 4)</h3><div class="quote">${esc(p.bitacora)}</div>
     <h3 style="margin:12px 0 4px;font-size:13px">Riesgo BIM principal · severidad ${p.sev} (P${r.p}×I${r.i})</h3><div style="font-size:12.8px">${esc(r.r)}<div class="psub">Mitigación: ${esc(r.mit)}</div></div></div></div>
    <h3 style="margin:14px 0 6px;font-size:13px">Alertas activas (${A.length})</h3><div class="grid g2">${A.map(alertHTML).join('') || '<p class="note">Sin alertas activas.</p>'}</div></div>`;
  $('#modal').classList.add('on');
  bindAlerts($('#modalBox')); bindTips($('#modalBox'));
  Viewer3D.start($('#cv3d'), p, s);
}
function closeModal(){ $('#modal').classList.remove('on'); Viewer3D.stop(); }
$('#modal').addEventListener('click', e => { if(e.target.id === 'modal') closeModal(); });
$('#scrim').addEventListener('click', closeDrawer);
document.addEventListener('keydown', e => { if(e.key === 'Escape'){ closeModal(); closeDrawer(); } });

function csv(list, name){
  const keys = ['cui','nombre','provincia','organo','etapa','semaforo','semCalc','plazoPlan','plazoReal','desviacion','fisico','financiero','spi','cpi','monto','pob','sev'];
  const txt = [keys.join(';')].concat(list.map(p => keys.map(k => typeof p[k] === 'number' ? String(+p[k].toFixed(4)).replace('.',',') : `"${String(p[k]).replace(/"/g,'""')}"`).join(';'))).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + txt], {type:'text/csv;charset=utf-8'})); a.download = name + '.csv'; a.click();
}

/* =====================================================================
   10. PESTAÑA 5 · DESPLIEGUE INSTITUCIONAL PMO-BIM (gestión del cambio)
   ===================================================================== */
const TALLERES = [
  ['PMO-EGP (equipo núcleo)','Inducción ISO 19650, CDE y roles de información','2026-12-14','2026-12-23','En curso'],
  ['UF – GRDS / GRDE','Preinversión con LOD 200 y saneamiento GIS-BIM','2027-01-18','2027-01-29','Programado'],
  ['UEI – Subgerencia de Estudios (GRI)','Modelado federado y clash detection (LOD 300–350)','2027-01-11','2027-02-05','Programado'],
  ['Obras – Subgerencia de Obras (GRI)','Planificación 4D, Last Planner System y PPC','2027-02-08','2027-03-05','Programado'],
  ['Supervisión','Supervisión con modelo, BCF y protocolos digitales','2027-03-01','2027-03-19','Programado'],
  ['Logística – OEC / Abastecimiento','TDR y bases con requisitos de información (EIR/BEP)','2027-03-15','2027-03-26','Programado'],
  ['GRPPAT – Planeamiento y Presupuesto','Costos 5D y programación multianual','2027-04-05','2027-04-16','Programado'],
  ['Liquidaciones / Contabilidad','As-Built LOD 500, COBie y cierre Formato 09','2027-04-19','2027-05-07','Programado'],
  ['Asesoría Jurídica','Cláusulas BIM y propiedad de la información','2027-05-10','2027-05-14','Programado'],
  ['Alta Dirección','Gobierno de datos: tablero PMO y decisiones','2027-06-01','2027-06-04','Programado']
];
const HITOS = [['2027-01-29','Aprobación del Plan de Implementación BIM'],['2027-02-26','CDE institucional operativo'],['2027-03-31','Piloto BIM en 2 inversiones'],['2027-06-25','Evaluación de madurez BIM']];
const ADOPCION = [['UF',45,80],['UEI',32,80],['Obras',38,75],['Supervisión',22,70],['Logística',12,60]];
function renderDespliegue(){
  const LD = d => typeof d === 'string' ? new Date(d + 'T00:00') : d, t0 = new Date(2026,11,1), t1 = new Date(2027,5,30), span = t1 - t0, X = d => (LD(d) - t0) / span * 100;
  const months = []; for(let d = new Date(t0); d <= t1; d.setMonth(d.getMonth()+1)) months.push(new Date(d));
  const capac = 46, total = 180;
  $('#v-despliegue').innerHTML = `
  <div class="sec-head"><h2>5. Despliegue institucional PMO-BIM y gestión del cambio</h2><p>Plan de acción de difusión para que la metodología no quede aislada en el equipo técnico: talleres por gerencia, adopción por unidad orgánica, hitos de capacitación y cumplimiento del Plan de Implementación BIM del GORE Huánuco. ${SIM} Propuesta de cronograma, sujeta a aprobación.</p>
   <div class="acts"><button class="btn pri" onclick="printDespliegue()">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button></div></div>
  <div class="grid g4" style="margin-bottom:16px">${stat('Cumplimiento del Plan de Implementación BIM','34%','fase 2 de 5 en curso')}${stat('Personal capacitado',`${capac} / ${total}`,pc(capac/total)+' de la meta 2027')}${stat('Talleres programados',TALLERES.length,'1 en curso · Dic 2026 – Jun 2027')}${stat('Adopción promedio',pc(avg(ADOPCION,a=>a[1])/100),'meta dic. 2027: '+pc(avg(ADOPCION,a=>a[2])/100))}</div>
  <div class="card" style="margin-bottom:16px"><h3>Hoja de ruta del Plan de Implementación BIM</h3><p class="hint">Alineada al Plan BIM Perú y a la NTP-ISO 19650</p>
   <div class="steps">${[['Diagnóstico de madurez','done'],['Plan de Implementación BIM','cur'],['Piloto en 2 inversiones',''],['Estándares: EIR, BEP, CDE',''],['Escalamiento a la cartera','']].map(([n,c],i)=>`<div class="st ${c}"><i></i><b>${i+1}. ${n}</b>${c==='done'?'Completado':c==='cur'?'En curso':'Pendiente'}</div>`).join('')}</div></div>
  <div class="grid" style="grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);margin-bottom:16px">
   <div class="card"><h3>Cronograma de talleres por gerencia</h3><p class="hint">Rombos = hitos del plan. Línea roja = fecha de corte.</p>
    <div class="gantt-row" style="font-size:11px;color:var(--ink3)"><div></div><div class="gantt-track" style="height:20px">${months.map(m=>`<span style="position:absolute;left:${X(m)}%;top:2px">${m.toLocaleDateString('es-PE',{month:'short',year:'2-digit'})}</span>`).join('')}</div></div>
    ${TALLERES.map(([g,tl,a,b,e])=>`<div class="gantt-row"><div><b>${g}</b><div class="psub">${tl}</div></div><div class="gantt-track"><div class="gantt-bar" style="left:${X(a)}%;width:${Math.max(1.5,X(b)-X(a))}%;background:${e==='En curso'?'var(--s2)':'var(--s1)'}" ${tAttr(`<b>${g}</b><br>${tl}<br>${fd(LD(a))} – ${fd(LD(b))} · ${e}`)}></div><div style="position:absolute;left:${X(CORTE)}%;top:0;bottom:0;width:2px;background:var(--crit)"></div></div></div>`).join('')}
    <div class="gantt-row"><div><b>Hitos del plan</b></div><div class="gantt-track">${HITOS.map(([d,n])=>`<div class="gantt-ms" style="left:calc(${X(d)}% - 6px)" ${tAttr(`<b>${n}</b><br>${fd(LD(d))}`)}></div>`).join('')}</div></div>
    <div class="lg" style="margin-top:8px"><span><i style="background:var(--s2)"></i>En curso</span><span><i style="background:var(--s1)"></i>Programado</span><span><i style="background:var(--navy);transform:rotate(45deg);width:9px;height:9px"></i>Hito</span></div></div>
   <div class="card"><h3>Nivel de adopción por unidad orgánica</h3><p class="hint">% de procesos de la unidad que ya usan el modelo o el CDE · marca negra = meta dic. 2027</p>
    ${barsH(ADOPCION.map(([u,a,m])=>({label:u,value:a,target:m,txt:`${a}% (meta ${m}%)`,color:'var(--s1)',tip:`<b>${u}</b><br>Adopción actual ${a}% · meta dic. 2027: ${m}%`})),{max:100,lw:86,rm:104,w:440,fmt:v=>f0(v)+'%'})}
    <table class="t" style="margin-top:8px"><tr><th>Unidad</th><th class="num">Actual</th><th class="num">Meta</th><th class="num">Brecha</th></tr>${ADOPCION.map(([u,a,m])=>`<tr><td>${u}</td><td class="num">${a}%</td><td class="num">${m}%</td><td class="num" style="color:var(--crit-t)">${a-m} pp</td></tr>`).join('')}</table>
    <h3 style="margin-top:14px;font-size:13px">Hitos de capacitación</h3>
    <dl class="kv"><dt>Horas lectivas impartidas</dt><dd>320 h</dd><dt>Especialistas certificados (ISO 19650)</dt><dd>12</dd><dt>Gerencias con taller concluido</dt><dd>0 de 10 (1 en curso)</dd><dt>Proyectos piloto con BEP aprobado</dt><dd>0 de 2</dd></dl></div>
  </div>
  <div class="card"><h3>Estrategia de gestión del cambio</h3><div class="grid g4" style="margin-top:8px">
   ${[['Patrocinio','Resolución de Gerencia General que institucionaliza la PMO-BIM y el CDE como repositorio único de entregables.'],['Comunicación','Boletín mensual con flyers de logros (pestaña de difusión) y sesión trimestral ante el directorio.'],['Capacidades','Ruta formativa por rol: formulador, evaluador, residente, supervisor, logística y liquidador.'],['Refuerzo','Los TDR y contratos exigen EIR/BEP; el tablero mide la adopción por unidad y la reporta a Gerencia General.']].map(([h,t])=>`<div><b>${h}</b><p class="note" style="color:var(--ink2);font-size:12.5px">${t}</p></div>`).join('')}</div></div>`;
  bindTips($('#v-despliegue'));
}

/* =====================================================================
   11. RIESGOS: MATRIZ DE CALOR 5×5, MONTE CARLO Y ROI
   ===================================================================== */
const MC = {minS:5, modeS:12, maxS:30, minR:20, modeR:35, maxR:50, n:10000, scope:'todas', res:null};
const ROI = {equipo:6, sueldo:9500, licencias:180000, equipo_hw:120000, capac:60000, consultas:240, diasMenos:9, critico:25, ggDia:4500, atrib:30};
const SLIDER_FMT = {
  minS:v=>v+'%', modeS:v=>v+'%', maxS:v=>v+'%', minR:v=>v+'%', modeR:v=>v+'%', maxR:v=>v+'%',
  equipo:v=>v, sueldo:v=>f0(v), licencias:v=>f0(v), equipo_hw:v=>f0(v), capac:v=>f0(v),
  consultas:v=>v, diasMenos:v=>v, critico:v=>v+'%', ggDia:v=>f0(v), atrib:v=>v+'%'
};
function tri(a, m, b){ const u = Math.random(), F = (m-a)/Math.max(1e-9, b-a); return u < F ? a + Math.sqrt(u*(b-a)*(m-a)) : b - Math.sqrt((1-u)*(b-a)*(b-m)); }
function runMC(){
  const L = P.filter(p => MC.scope === 'todas' || p.fase === MC.scope), sinB = new Float64Array(MC.n), conB = new Float64Array(MC.n);
  for(let k = 0; k < MC.n; k++){ let a = 0, b = 0; for(const p of L){ const ad = p.monto * tri(MC.minS, MC.modeS, MC.maxS)/100; a += ad; b += ad * (1 - tri(MC.minR, MC.modeR, MC.maxR)/100); } sinB[k] = a; conB[k] = b; }
  const q = (arr, x) => { const s = Array.from(arr).sort((u,v)=>u-v); return s[Math.floor(x*(s.length-1))]; };
  MC.res = {L, sinB, conB, p50s:q(sinB,.5), p80s:q(sinB,.8), p50c:q(conB,.5), p80c:q(conB,.8), mean:sum(Array.from(sinB),x=>x)/MC.n - sum(Array.from(conB),x=>x)/MC.n};
}
function histo(){
  const {sinB, conB} = MC.res, lo = Math.min(...conB), hi = Math.max(...sinB), nb = 40, w = Math.max(1e-6, (hi-lo)/nb);
  const bin = arr => { const h = new Array(nb).fill(0); arr.forEach(v => h[Math.min(nb-1, Math.floor((v-lo)/w))]++); const pts = []; h.forEach((c,i) => { pts.push([lo+i*w, c/arr.length*100]); pts.push([lo+(i+1)*w, c/arr.length*100]); }); return pts; };
  return lines([{name:'Sin BIM (costo de no usar BIM)',color:'var(--s2)',pts:bin(sinB)},{name:'Con prevención BIM-PMO',color:'var(--s1)',pts:bin(conB)}],
    {xmin:lo, xmax:hi, yfmt:v=>f1(v)+'%', xfmt:v=>'S/ '+f1(v)+' M', h:250, snap:40, vlines:[{x:MC.res.p80s,label:'P80 sin BIM',color:'var(--s2)'},{x:MC.res.p80c,label:'P80 con BIM',color:'var(--s1)'}]});
}
function roiCalc(){
  const costo = ROI.equipo*ROI.sueldo*12 + ROI.licencias + ROI.equipo_hw + ROI.capac;
  const dias = ROI.consultas * ROI.diasMenos * ROI.critico/100;
  const bDias = dias * ROI.ggDia;
  const bAdic = (MC.res ? MC.res.mean : 0) * 1e6 * ROI.atrib/100 / 3;
  const ben = bDias + bAdic, roi = costo > 0 ? (ben - costo) / costo : 0;
  return {costo, dias, bDias, bAdic, ben, roi, bc: costo > 0 ? ben/costo : 0, payback: ben > 0 ? costo / (ben/12) : 0};
}
function slider(obj, key, lbl, min, max, step, cb){
  return `<div class="slider-row"><label>${lbl}</label><output id="o-${key}">${SLIDER_FMT[key](obj[key])}</output><input type="range" min="${min}" max="${max}" step="${step}" value="${obj[key]}" data-k="${key}" data-cb="${cb}"></div>`;
}
function renderMcResults(){
  const mr = MC.res, auditado = sum(P, p => p.ahorroClash);
  const mcH = $('#mcHistoBox'), mcK = $('#mcKpisBox');
  if(mcH) mcH.innerHTML = `${histo()}<div class="note">Distribución simulada del costo total de adicionales de ${mr.L.length} proyectos (frecuencia relativa por intervalo).</div>`;
  if(mcK) mcK.innerHTML = `<div class="stat" style="margin-bottom:8px"><div class="lbl">Costo de no usar BIM (P50 / P80)</div><div class="val" style="color:var(--crit-t)">${sm(mr.p50s)}</div><div class="sub">P80: ${sm(mr.p80s)}</div></div>
     <div class="stat" style="margin-bottom:8px"><div class="lbl">Con prevención BIM-PMO (P50 / P80)</div><div class="val">${sm(mr.p50c)}</div><div class="sub">P80: ${sm(mr.p80c)}</div></div>
     <div class="stat" style="margin-bottom:8px"><div class="lbl">Ahorro esperado (media)</div><div class="val" style="color:var(--good-t)">${sm(mr.mean)}</div><div class="sub">en el ciclo de inversión de la cartera</div></div>
     <div class="stat"><div class="lbl">Ahorro auditado (evidenciado en el CDE)</div><div class="val" style="color:var(--good-t)">${sm(auditado)}</div><div class="sub">${f0(sum(P,p=>(SUP[p.cui].clash||[0,0])[1]))} interferencias resueltas con BCF cerrado</div></div>`;
}
function renderRoiResults(){
  const r = roiCalc();
  const note = $('#roiAtribNote'), box = $('#roiResultsBox');
  if(note) note.innerHTML = `Adicionales evitados: ${ROI.atrib}% de la media Monte Carlo, anualizada en 3 años = <b>${sm(r.bAdic/1e6)}</b>/año.`;
  if(box) box.innerHTML = `<div class="grid g3"><div class="stat"><div class="lbl">ROI anual</div><div class="val" style="color:${r.roi>=0?'var(--good-t)':'var(--crit-t)'}">${pc(r.roi)}</div><div class="sub">(beneficio − costo) / costo</div></div><div class="stat"><div class="lbl">Beneficio / costo</div><div class="val">${f2(r.bc)}×</div><div class="sub">por cada S/ 1 invertido</div></div><div class="stat"><div class="lbl">Recuperación</div><div class="val">${f1(r.payback)} meses</div><div class="sub">payback simple</div></div></div>
     <div style="margin-top:12px">${barsH([{label:'Costo operativo PMO',value:r.costo/1e6,color:'var(--s2)',txt:sm(r.costo/1e6)},{label:'Días ahorrados en consultas',value:r.bDias/1e6,color:'var(--s1)',txt:`${sm(r.bDias/1e6)} (${f0(r.dias)} d)`},{label:'Adicionales evitados',value:r.bAdic/1e6,color:'var(--s1)',txt:sm(r.bAdic/1e6)},{label:'Ahorro neto al Estado',value:Math.max(0,(r.ben-r.costo)/1e6),color:'var(--s3)',txt:sm((r.ben-r.costo)/1e6)}],{lw:165,rm:135,fmt:v=>f1(v),w:540})}</div>
     <div class="note">Lectura: la PMO-BIM ${r.roi>=0?'genera ahorro neto':'aún no cubre su costo'}; con estos supuestos cada sol del presupuesto PMO devuelve S/ ${f2(r.bc)} en prevención.</div>`;
  if(box) bindTips(box);
}
let heatSel = null;
function renderRiesgos(){
  if(!MC.res) runMC();
  const cell = (pr, im) => P.filter(p => RISK[p.cui].p === pr && RISK[p.cui].i === im);
  const zone = s => s >= 15 ? ['#f7c9c9','#b3201f'] : s >= 8 ? ['#fbd9c6','#8a3a12'] : s >= 4 ? ['#fdecbf','#7a5600'] : ['#d4f0d8','#006c10'];
  let hm = `<svg viewBox="0 0 470 380" width="100%" style="max-width:520px">`;
  for(let im = 5; im >= 1; im--) for(let pr = 1; pr <= 5; pr++){
    const L = cell(pr, im), x = 60 + (pr-1)*80, y = 10 + (5-im)*66, [bg, fg] = zone(pr*im), sel = heatSel && heatSel[0]===pr && heatSel[1]===im;
    hm += `<g class="hc" data-p="${pr}" data-i="${im}" style="cursor:pointer" ${tAttr(`<b>Probabilidad ${pr} × Impacto ${im} = ${pr*im}</b><br>${L.length ? L.map(p=>'• '+short(p.nombre,50)).join('<br>') : 'Sin riesgos'}`)}><rect x="${x}" y="${y}" width="78" height="64" rx="5" fill="${bg}" stroke="${sel?'#191919':'#fff'}" stroke-width="${sel?2.5:2}"/>
      <text x="${x+6}" y="${y+14}" font-size="10" fill="${fg}">${pr*im}</text>${L.length?`<circle cx="${x+39}" cy="${y+36}" r="15" fill="#fff" stroke="${fg}" stroke-width="2"/><text x="${x+39}" y="${y+41}" text-anchor="middle" font-size="14" font-weight="700" fill="${fg}">${L.length}</text>`:''}</g>`;
  }
  for(let k=1;k<=5;k++){ hm += `<text class="ax" x="${60+(k-1)*80+39}" y="356" text-anchor="middle">${k}</text><text class="ax" x="48" y="${10+(5-k)*66+36}" text-anchor="end">${k}</text>`; }
  hm += `<text class="ax" x="260" y="374" text-anchor="middle">Probabilidad →</text><text class="ax" transform="translate(16 180) rotate(-90)" text-anchor="middle">Impacto →</text></svg>`;
  const selL = heatSel ? cell(heatSel[0], heatSel[1]) : P.slice().sort((a,b)=>b.sev-a.sev);
  $('#v-riesgos').innerHTML = `
  <div class="sec-head"><h2>Riesgos BIM, exposición económica y retorno de la PMO</h2><p>Matriz de calor 5×5 construida a partir de la bitácora narrativa (Matriz 4), simulación Monte Carlo del costo de no usar BIM frente al ahorro con prevención BIM-PMO, y calculadora de ROI para sustentar la sostenibilidad de la PMO ante la Oficina de Planeamiento y Presupuesto.</p>
   <div class="acts"><button class="btn pri" onclick="printRiesgos()">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button></div></div>
  <div class="grid g2" style="margin-bottom:16px">
   <div class="card"><h3>Matriz de calor 5×5 interactiva</h3><p class="hint">Clic en una celda para filtrar el registro. Zonas: ≥15 crítica · 8–14 alta · 4–7 media · &lt;4 baja. Probabilidad e impacto asignados por la PMO ${SIM}</p>${hm}<div class="lg"><span><i style="background:#f7c9c9"></i>Crítica ≥15</span><span><i style="background:#fbd9c6"></i>Alta 8–14</span><span><i style="background:#fdecbf"></i>Media 4–7</span><span><i style="background:#d4f0d8"></i>Baja</span></div></div>
   <div class="card"><h3>Registro de riesgos ${heatSel?`· celda P${heatSel[0]}×I${heatSel[1]} <button class="btn sm" id="hmClear">Ver todos</button>`:'(ordenado por severidad)'}</h3><p class="hint">Exposición = sobrecosto estimado si el riesgo se materializa ${SIM}</p><div class="tbl-wrap" style="max-height:400px;overflow:auto"><table class="t"><thead><tr><th>Proyecto / riesgo</th><th class="num">Sev.</th><th class="num">Exposición</th><th>Mitigación BIM</th></tr></thead><tbody>
    ${selL.map(p=>{const R=RISK[p.cui];return `<tr class="click" data-cui="${p.cui}"><td><div class="pname" style="font-size:12.3px">${esc(short(p.nombre,52))}</div><div class="psub">${esc(R.r)}</div></td><td class="num"><span class="chip ${p.sev>=15?'rojo':p.sev>=8?'amarillo':'verde'}">${p.sev}</span></td><td class="num">${sm(R.exp)}</td><td class="psub">${esc(R.mit)}</td></tr>`;}).join('') || '<tr><td colspan="4" class="note">Sin riesgos en esta celda.</td></tr>'}</tbody></table></div></div>
  </div>
  <div class="card" style="margin-bottom:16px"><h3>Simulador de exposición económica (Monte Carlo · ${f0(MC.n)} iteraciones)</h3><p class="hint">Adicionales por proyecto ~ distribución triangular sobre el monto ${SIM}; la prevención BIM-PMO reduce cada adicional según otra triangular. Valores referenciales editables.</p>
   <div class="grid" style="grid-template-columns:300px minmax(0,1fr) 260px">
    <div><div class="fld" style="margin-bottom:10px">Alcance<select id="mcScope">${[['todas','Toda la cartera'],...Object.entries(FASES).map(([k,f])=>[k,f.nombre])].map(([k,n])=>`<option value="${k}" ${MC.scope===k?'selected':''}>${n}</option>`).join('')}</select></div>
     <b style="font-size:12px">Adicionales sin BIM (% del monto)</b>${slider(MC,'minS','Mínimo',0,15,1,'mc')}${slider(MC,'modeS','Más probable',3,25,1,'mc')}${slider(MC,'maxS','Máximo',10,50,1,'mc')}
     <b style="font-size:12px">Reducción por prevención BIM-PMO</b>${slider(MC,'minR','Mínima',10,50,1,'mc')}${slider(MC,'modeR','Más probable',20,70,1,'mc')}${slider(MC,'maxR','Máxima',30,90,1,'mc')}
     <button class="btn pri" id="mcRun" style="width:100%">↻ Volver a simular</button></div>
    <div id="mcHistoBox"></div>
    <div id="mcKpisBox"></div>
   </div></div>
  <div class="card"><h3>Calculadora de ROI de la metodología BIM-Lean en el GORE Huánuco</h3><p class="hint">Compara los días ahorrados en absolución de consultas (BCF/CDE) y los adicionales evitados frente al costo operativo anual del equipo PMO ${SIM}</p>
   <div class="grid" style="grid-template-columns:300px 300px minmax(0,1fr)">
    <div><b style="font-size:12px">Costo operativo PMO (anual)</b>${slider(ROI,'equipo','Profesionales PMO-BIM',2,15,1,'roi')}${slider(ROI,'sueldo','Remuneración mensual (S/)',5000,15000,500,'roi')}${slider(ROI,'licencias','Licencias BIM y CDE (S/)',0,500000,10000,'roi')}${slider(ROI,'equipo_hw','Equipamiento amortizado (S/)',0,300000,10000,'roi')}${slider(ROI,'capac','Capacitación (S/)',0,200000,5000,'roi')}</div>
    <div><b style="font-size:12px">Beneficio por absolución de consultas</b>${slider(ROI,'consultas','Consultas / RFI por año',50,800,10,'roi')}${slider(ROI,'diasMenos','Días menos por consulta (BCF)',1,25,1,'roi')}${slider(ROI,'critico','% en ruta crítica',5,60,1,'roi')}${slider(ROI,'ggDia','Gasto general diario evitado (S/)',1000,12000,250,'roi')}${slider(ROI,'atrib','% del ahorro Monte Carlo atribuible a la PMO',5,100,5,'roi')}
     <div class="note" id="roiAtribNote"></div></div>
    <div id="roiResultsBox"></div>
   </div></div>`;
  renderMcResults(); renderRoiResults();
  const v = $('#v-riesgos');
  v.querySelectorAll('.hc').forEach(c => c.onclick = () => { const k = [+c.dataset.p, +c.dataset.i]; heatSel = heatSel && heatSel[0]===k[0] && heatSel[1]===k[1] ? null : k; renderRiesgos(); });
  v.querySelectorAll('tr.click').forEach(tr => tr.onclick = () => openProject(+tr.dataset.cui));
  if($('#hmClear')) $('#hmClear').onclick = e => { e.stopPropagation(); heatSel = null; renderRiesgos(); };
  let mcTimer = 0;
  v.querySelectorAll('input[type=range]').forEach(inp => inp.oninput = () => {
    const isMc = inp.dataset.cb === 'mc', o = isMc ? MC : ROI, k = inp.dataset.k;
    o[k] = +inp.value;
    if(isMc){
      if(MC.minS >= MC.modeS) MC.modeS = MC.minS + 1;
      if(MC.modeS >= MC.maxS) MC.maxS = MC.modeS + 1;
      if(MC.minR >= MC.modeR) MC.modeR = MC.minR + 1;
      if(MC.modeR >= MC.maxR) MC.maxR = MC.modeR + 1;
      ['minS','modeS','maxS','minR','modeR','maxR'].forEach(sk => {
        const el = v.querySelector(`input[data-k="${sk}"]`), out = $(`#o-${sk}`);
        if(el) el.value = MC[sk]; if(out) out.textContent = SLIDER_FMT[sk](MC[sk]);
      });
      clearTimeout(mcTimer);
      mcTimer = setTimeout(() => { runMC(); renderMcResults(); renderRoiResults(); }, 100);
    } else {
      const out = $(`#o-${k}`); if(out) out.textContent = SLIDER_FMT[k](ROI[k]);
      renderRoiResults();
    }
  });
  $('#mcScope').onchange = e => { MC.scope = e.target.value; runMC(); renderMcResults(); renderRoiResults(); };
  $('#mcRun').onclick = () => { runMC(); renderMcResults(); renderRoiResults(); };
  bindTips(v);
}

/* =====================================================================
   12. GENERADOR DE FLYERS E INFOGRAFÍAS (PNG 1:1 y 9:16)
   ===================================================================== */
const FLY = {cui:9900009, metric:'auto', fmt:'1:1', tpl:'institucional'};
function flyerData(){
  const scope = FLY.cui;
  if(String(scope).startsWith('f:') || scope === 'cartera'){
    const k = scope === 'cartera' ? null : scope.slice(2), L = k ? P.filter(p=>p.fase===k) : P, K = portfolio(L);
    const nm = k ? FASES[k].nombre : 'Cartera de inversiones 2026';
    const M = {
      ahorro:[sm(K.ahorro).replace('S/ ',''), 'S/ ahorrados con Clash Detection', `${f0(K.resueltas)} interferencias resueltas antes de llegar a obra`],
      pob:[f0(K.pob), 'habitantes beneficiados', `${L.length} inversiones en ${new Set(L.map(p=>p.provincia)).size} provincias de Huánuco`],
      dias:['−'+f0(K.dias), 'días de paralización evitables', 'gestionando consultas en el Entorno Común de Datos (CDE)'],
      fisico:[pc(K.fis), 'de avance físico ponderado', `SPI(t) ${f2(K.spi)} · CPI ${f2(K.cpi)}`]};
    const key = FLY.metric === 'auto' || !M[FLY.metric] ? (K.ahorro > 0 ? 'ahorro' : 'pob') : FLY.metric;
    return {tag: k ? 'FASE ' + FASES[k].n + ' · ' + FASES[k].corto.toUpperCase() : 'CARTERA PMO-BIM', title:nm, sub:'Ejercicio académico', big:M[key][0], line:M[key][1], desc:M[key][2],
      chips:[['Proyectos',L.length],['Población',f0(K.pob)],['Madurez BIM',f1(K.madurez)+'/3']], opts:Object.keys(M)};
  }
  const p = byCui[scope], s = SUP[scope], c = s.clash;
  const M = {
    eir:[s.eir+'%', 'de cumplimiento EIR', c ? (c[2]===0 ? 'y 0 interferencias críticas pendientes: modelo 3D compatibilizado' : `y ${c[2]} interferencia${c[2]===1?'':'s'} crítica${c[2]===1?'':'s'} en resolución con BCF`) : `requisitos de información del cliente atendidos`],
    clash: c ? [f0(c[1]), 'colisiones resueltas en 3D', `antes de obra · ${c[2]} críticas abiertas`] : null,
    pob:[f0(p.pob), 'habitantes beneficiados', `en la provincia de ${p.provincia}`],
    fisico:[pc(p.fisico), 'de avance físico', `avance financiero ${pc(p.financiero)} · ${p.etapa}`],
    ahorro: c ? [sm(p.ahorroClash).replace('S/ ',''), 'S/ en adicionales evitados', 'gracias a la detección temprana de interferencias'] : null,
    ppc: s.ppc ? [s.ppc.at(-1)+'%', 'PPC semanal Lean', 'compromisos cumplidos del Last Planner System'] : null,
    lod: [s.lod, 'nivel de desarrollo del modelo', `madurez BIM ${f1(s.madurez)}/3`]};
  Object.keys(M).forEach(k => !M[k] && delete M[k]);
  const key = FLY.metric === 'auto' || !M[FLY.metric] ? (s.eir >= 85 ? 'eir' : c ? 'clash' : 'pob') : FLY.metric;
  return {tag: FASES[p.fase].corto.toUpperCase() + ' · CUI ' + p.cui, title:p.nombre, sub:'Provincia de ' + p.provincia, big:M[key][0], line:M[key][1], desc:M[key][2],
    chips:[['EIR',s.eir+'%'],['Interf. críticas',c?c[2]:'n.a.'],['Población',f0(p.pob)]], opts:Object.keys(M)};
}
function rrect(ctx, x, y, w, h, r){
  ctx.beginPath();
  if(ctx.roundRect){ ctx.roundRect(x, y, w, h, r); return; }
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r); ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h); ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r); ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
function wrapText(ctx, text, x, y, maxW, lh, maxLines = 4){
  const words = text.split(' '); let line = '', n = 0;
  for(let i = 0; i < words.length; i++){ const t = line ? line + ' ' + words[i] : words[i];
    if(ctx.measureText(t).width > maxW && line){ if(n === maxLines - 1){ ctx.fillText(line + '…', x, y); return y + lh; } ctx.fillText(line, x, y); line = words[i]; y += lh; n++; } else line = t; }
  ctx.fillText(line, x, y); return y + lh;
}
function drawFlyer(cv){
  const d = flyerData(), sq = FLY.fmt === '1:1', W = 1080, H = sq ? 1080 : 1920, ctx = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const T = {institucional:{bg:'#0e3d7e',bg2:'#0b3168',ink:'#ffffff',ink2:'#c9d8ee',acc:'#f2a600',line:'rgba(255,255,255,.08)'},
             moderno:{bg:'#0b2a3f',bg2:'#00594f',ink:'#ffffff',ink2:'#bfe6dc',acc:'#00d4a8',line:'rgba(255,255,255,.07)'},
             claro:{bg:'#f6f8fb',bg2:'#e3eefc',ink:'#0e3d7e',ink2:'#38506e',acc:'#f47230',line:'rgba(14,61,126,.07)'}}[FLY.tpl];
  const gr = ctx.createLinearGradient(0,0,W,H); gr.addColorStop(0,T.bg); gr.addColorStop(1,T.bg2); ctx.fillStyle = gr; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = T.line; ctx.lineWidth = 2;
  for(let x = -H; x < W + H; x += 60){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x + H*0.577, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x - H*0.577, H); ctx.stroke(); }
  const iso = (ox, oy, s, h, col) => { const a = s*0.866, b = s*0.5;
    ctx.fillStyle = col[0]; ctx.beginPath(); ctx.moveTo(ox,oy-h); ctx.lineTo(ox+a,oy-b-h); ctx.lineTo(ox,oy-2*b-h); ctx.lineTo(ox-a,oy-b-h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col[1]; ctx.beginPath(); ctx.moveTo(ox,oy-h); ctx.lineTo(ox+a,oy-b-h); ctx.lineTo(ox+a,oy-b); ctx.lineTo(ox,oy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col[2]; ctx.beginPath(); ctx.moveTo(ox,oy-h); ctx.lineTo(ox-a,oy-b-h); ctx.lineTo(ox-a,oy-b); ctx.lineTo(ox,oy); ctx.closePath(); ctx.fill(); };
  const cx = W - 205, cy = sq ? 320 : 470, al = FLY.tpl === 'claro' ? ['#84b9f3','#257de0','#1b64be'] : ['rgba(255,255,255,.30)','rgba(255,255,255,.16)','rgba(255,255,255,.08)'];
  iso(cx, cy, 115, 170, al); iso(cx - 105, cy + 56, 75, 84, al); iso(cx + 90, cy + 54, 65, 56, al);
  ctx.fillStyle = T.acc; ctx.beginPath(); ctx.arc(cx + 18, cy - 236, 13, 0, 7); ctx.fill();
  const M = 76; ctx.fillStyle = T.ink; ctx.font = '700 30px system-ui, Segoe UI, sans-serif'; ctx.fillText('EJERCICIO ACADÉMICO · DATOS FICTICIOS', M, 98);
  ctx.fillStyle = T.ink2; ctx.font = '500 23px system-ui, Segoe UI, sans-serif'; ctx.fillText('PMO-BIM · No es información oficial', M, 134);
  ctx.fillStyle = T.acc; ctx.fillRect(M, 158, 90, 6);
  let y = sq ? 236 : 410;
  ctx.font = '700 23px system-ui, Segoe UI, sans-serif'; const tw = ctx.measureText(d.tag).width + 36;
  ctx.fillStyle = T.acc; rrect(ctx, M, y - 32, tw, 46, 23); ctx.fill(); ctx.fillStyle = FLY.tpl === 'claro' ? '#fff' : '#0b0b0b'; ctx.fillText(d.tag, M + 18, y - 2);
  y += sq ? 182 : 290;
  ctx.fillStyle = T.ink; let fs = sq ? 196 : 220; ctx.font = `800 ${fs}px system-ui, Segoe UI, sans-serif`; while(ctx.measureText(d.big).width > W - 2*M - 40 && fs > 88){ fs -= 10; ctx.font = `800 ${fs}px system-ui, Segoe UI, sans-serif`; }
  ctx.fillText(d.big, M - 6, y); y += sq ? 58 : 70;
  ctx.fillStyle = T.acc; ctx.font = `700 ${sq?44:50}px system-ui, Segoe UI, sans-serif`; y = wrapText(ctx, d.line, M, y, W - 2*M, sq ? 52 : 60, 2);
  ctx.fillStyle = T.ink2; ctx.font = `500 ${sq?28:32}px system-ui, Segoe UI, sans-serif`; y = wrapText(ctx, d.desc, M, y + 4, W - 2*M, sq ? 36 : 42, 2);
  y += sq ? 16 : 96;
  ctx.fillStyle = T.ink; ctx.font = `700 ${sq?33:38}px system-ui, Segoe UI, sans-serif`; y = wrapText(ctx, d.title, M, y, W - 2*M, sq ? 42 : 48, sq ? 2 : 4);
  ctx.fillStyle = T.ink2; ctx.font = `500 ${sq?24:28}px system-ui, Segoe UI, sans-serif`; ctx.fillText(d.sub, M, Math.min(y, sq ? 812 : H - 460));
  const chipY = sq ? H - 224 : H - 416, cw = (W - 2*M - 40) / 3;
  d.chips.forEach(([l,v], i) => { const x = M + i*(cw + 20);
    ctx.fillStyle = FLY.tpl === 'claro' ? '#ffffff' : 'rgba(255,255,255,.10)'; rrect(ctx, x, chipY, cw, 108, 16); ctx.fill();
    ctx.fillStyle = T.ink2; ctx.font = '500 23px system-ui, Segoe UI, sans-serif'; ctx.fillText(l, x + 22, chipY + 38);
    ctx.fillStyle = T.ink; ctx.font = '800 38px system-ui, Segoe UI, sans-serif'; ctx.fillText(String(v), x + 22, chipY + 86); });
  ctx.fillStyle = FLY.tpl === 'claro' ? 'rgba(14,61,126,.12)' : 'rgba(0,0,0,.22)'; ctx.fillRect(0, H - 88, W, 88);
  ctx.fillStyle = T.ink2; ctx.font = '500 20px system-ui, Segoe UI, sans-serif';
  ctx.fillText(`Ejercicio de curso con inversiones ficticias · Corte ${fd(CORTE)} · Sello ${HASH.slice(0,12)}`, M, H - 36);
}
function setFlyer(cui){ FLY.cui = cui; FLY.metric = 'auto'; renderDifusion(); }
function renderDifusion(){
  const d = flyerData();
  $('#v-difusion').innerHTML = `
  <div class="sec-head"><h2>Generador de flyers e infografías para difusión</h2><p>Toma automáticamente los KPIs del proyecto o de la fase y los renderiza en plantillas para practicar la difusión de resultados: 1:1 para redes sociales y 9:16 para estados y boletines internos. Cada pieza lleva la fecha de corte y el sello de integridad del dato.</p></div>
  <div class="grid" style="grid-template-columns:330px minmax(0,1fr)">
   <div class="card"><div class="fld" style="margin-bottom:10px">Proyecto o fase<select id="flyScope"><option value="cartera">Toda la cartera</option>${Object.entries(FASES).map(([k,f])=>`<option value="f:${k}">Fase: ${f.nombre}</option>`).join('')}${P.map(p=>`<option value="${p.cui}">${short(p.nombre,48)}</option>`).join('')}</select></div>
    <div class="fld" style="margin-bottom:10px">KPI destacado<select id="flyMetric"><option value="auto">Automático (mejor logro verificable)</option>${d.opts.map(o=>`<option value="${o}" ${FLY.metric===o?'selected':''}>${{eir:'Cumplimiento EIR',clash:'Colisiones resueltas',pob:'Población beneficiada',fisico:'Avance físico',ahorro:'Ahorro BIM',ppc:'PPC semanal',lod:'Nivel LOD',dias:'Días de paralización evitables'}[o]}</option>`).join('')}</select></div>
    <div class="fld" style="margin-bottom:10px">Formato<select id="flyFmt"><option value="1:1">1:1 · redes sociales (1080×1080)</option><option value="9:16" ${FLY.fmt==='9:16'?'selected':''}>9:16 · estados / boletín (1080×1920)</option></select></div>
    <div class="fld" style="margin-bottom:14px">Plantilla<select id="flyTpl">${['institucional','moderno','claro'].map(t=>`<option ${FLY.tpl===t?'selected':''}>${t}</option>`).join('')}</select></div>
    <button class="btn pri" id="flyDl" style="width:100%;justify-content:center">⇩ Descargar PNG</button>
    <div class="quote" style="margin-top:14px"><b>Texto sugerido para la publicación:</b><br>${esc(d.title)}: ${esc(d.big)} ${esc(d.line)} ${esc(d.desc)}. #BIM #EjercicioAcadémico</div>
    <p class="note">Los valores provienen del tablero; si un KPI es un ${SIM} se debe validar en el CDE antes de publicar.</p></div>
   <div class="flyer-prev"><canvas id="flyCv"></canvas></div></div>`;
  $('#flyScope').value = String(FLY.cui);
  drawFlyer($('#flyCv'));
  $('#flyScope').onchange = e => { FLY.cui = /^\d+$/.test(e.target.value) ? +e.target.value : e.target.value; FLY.metric = 'auto'; renderDifusion(); };
  $('#flyMetric').onchange = e => { FLY.metric = e.target.value; renderDifusion(); };
  $('#flyFmt').onchange = e => { FLY.fmt = e.target.value; renderDifusion(); };
  $('#flyTpl').onchange = e => { FLY.tpl = e.target.value; renderDifusion(); };
  $('#flyDl').onclick = () => { $('#flyCv').toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `flyer_${String(FLY.cui).replace(':','_')}_${FLY.fmt.replace(':','x')}.png`; a.click(); }, 'image/png'); };
}

/* =====================================================================
   13. REPORTES DE ALTA DIRECCIÓN: BRIEF, ACTA ICE, FICHA DE BUENA PRÁCTICA
   ===================================================================== */
const DOC = {tipo:'brief', scope:'cartera', sesion:'ICE', html:''};
const scopeList = sc => sc === 'cartera' ? P : sc.startsWith('f:') ? P.filter(p => p.fase === sc.slice(2)) : [byCui[+sc]];
const scopeName = sc => sc === 'cartera' ? 'Cartera de ejercicio (12 inversiones ficticias)' : sc.startsWith('f:') ? 'Fase ' + FASES[sc.slice(2)].nombre : byCui[+sc].nombre + ' (CUI ' + sc + ')';
function setDoc(cui){ DOC.scope = String(cui); renderDocumentos(); }
function topIssues(L, n = 3){
  const seen = new Set(), out = [];
  ALERTS.filter(a => L.includes(byCui[a.cui])).sort((a,b) => b.exp - a.exp).forEach(a => { if(!seen.has(a.cui) && out.length < n){ seen.add(a.cui); out.push(a); } });
  return out;
}
function srcLine(){ return 'Ejercicio académico con inversiones ficticias, no es información oficial · ' + SOURCES.map(s => `${s.corto} ${fdt(s.ts)}`).join(' · ') + ` · Sello SHA-256 ${HASH.slice(0,16)}`; }

function docBrief(sc){
  const L = scopeList(sc), K = portfolio(L), I = topIssues(L), cnt = s => L.filter(p => p.semCalc === s).length;
  return `<h1>Reporte Ejecutivo · One-Page Decision Brief</h1>
  <div class="psub" style="font-size:12px">Para: Gobernador Regional y Gerente General Regional · De: Dirección PMO-EGP · Fecha: ${fd(CORTE)} · Asunto: ${esc(scopeName(sc))}</div>
  <h2>1. Semáforo de impacto y valor público</h2>
  <div class="grid g6" style="gap:8px">
   ${[['Avance físico / financiero',`${pc(K.fis)} / ${pc(K.fin)}`,'SIAF y valorizaciones'],['SPI(t) · CPI',`${f2(K.spi)} · ${f2(K.cpi)}`,`${L.filter(p=>p.spi<G.spiUmbral).length} de ${L.length} bajo ${f2(G.spiUmbral)}`],['Semáforo calculado',`${cnt('Rojo')} R · ${cnt('Amarillo')} A · ${cnt('Verde')} V`,`reportado: ${L.filter(p=>p.semaforo==='Rojo').length} R`],['Población beneficiada',f0(K.pob),`${f0(K.pobRojo)} en proyectos en rojo`],['Ahorro BIM (soles)',sm(K.ahorro),`${f0(K.resueltas)} interferencias evitadas`],['Ahorro Lean (días)',`−${f0(K.dias)} días`,'tiempo en cola recuperable']].map(([l,v,s])=>`<div class="stat"><div class="lbl">${l}</div><div class="val" style="font-size:19px">${v}</div><div class="sub">${s}</div></div>`).join('')}</div>
  <h2>2. Cuellos de botella críticos (${I.length})</h2>
  <table class="t"><thead><tr><th>#</th><th>Inversión</th><th>Alerta temprana</th><th>Causa raíz</th><th class="num">Impacto económico</th></tr></thead><tbody>
   ${I.length ? I.map((a,i)=>{const p=byCui[a.cui];return `<tr><td>${i+1}</td><td><b>${esc(short(p.nombre,60))}</b><div class="psub">CUI ${p.cui} · ${p.etapa}</div></td><td>${esc(a.ttl)}</td><td>${esc(p.hito)}: ${esc(p.unidadRetiene)} (${p.tCola} d en cola)</td><td class="num"><b>${sm(RISK[p.cui].exp)}</b><div class="psub">exposición · ${p.desviacion} d de retraso</div></td></tr>`;}).join('') : '<tr><td colspan="5" class="note">Sin cuellos de botella críticos activos bajo los umbrales vigentes.</td></tr>'}</tbody></table>
  <h2>3. Decisiones requeridas de Alta Dirección</h2>
  <table class="t"><thead><tr><th>#</th><th>Decisión</th><th>Opciones concretas de desbloqueo</th><th>Tipo</th><th>Fecha límite</th></tr></thead><tbody>
   ${I.length ? I.map((a,i)=>{const R=RISK[a.cui];return `<tr><td>${i+1}</td><td><b>${esc(R.dec)}</b><div class="psub">${esc(short(byCui[a.cui].nombre,55))}</div></td><td>${R.ops.map(esc).join('<br>')}</td><td>${R.tipoD}</td><td><b>${fd(a.limite)}</b></td></tr>`;}).join('') : '<tr><td colspan="5" class="note">No se requieren decisiones de desbloqueo inmediato en este alcance.</td></tr>'}</tbody></table>
  <h2>4. Compromisos y responsables</h2>
  <table class="t"><thead><tr><th>Compromiso</th><th>Responsable</th><th>Fecha</th><th>Evidencia verificable</th></tr></thead><tbody>
   ${I.map(a=>{const p=byCui[a.cui];return `<tr><td>Ejecutar la opción aprobada y liberar «${esc(p.hito)}»</td><td>${esc(a.resp)}</td><td>${fd(a.limite)}</td><td>CDE/02-SHARED/${p.cui} · ${p.fase==='ejecucion'||p.fase==='liquidacion'?'INFOBRAS':'Invierte.pe'} · SIAF</td></tr>`;}).join('')}
   <tr><td>Reportar el avance de los compromisos en el tablero</td><td>Dirección PMO-EGP</td><td>${fd(addBusinessDays(CORTE,5))}</td><td>Tablero PMO-BIM (nuevo corte)</td></tr></tbody></table>
  <p class="note">Cifras: ${srcLine()}. Montos, población y ahorros BIM son supuestos referenciales de la PMO.</p>`;
}

function docActa(sc){
  const L = scopeList(sc), A = ALERTS.filter(a => L.includes(byCui[a.cui])).slice(0, 10), n = 47 + ['ICE','Lookahead','Comité de Inversiones'].indexOf(DOC.sesion);
  const area = a => { const p = byCui[a.cui]; return a.regla === 'PPC' ? 'Supervisión' : /Abastecimiento|OEC/.test(p.unidadRetiene) ? 'Logística' : AREA(p.organo); };
  const acuerdo = a => { const p = byCui[a.cui], R = RISK[a.cui];
    return a.regla === 'SPI' ? `Liberar «${p.subproceso}» retenido en ${p.unidadRetiene} y reprogramar el hito «${p.hito}»`
      : a.regla === 'PPC' ? 'Levantar las restricciones del Lookahead (6 semanas) y recuperar PPC ≥ 80% en dos semanas'
      : a.regla === 'Riesgo' ? `${R.dec}: ${R.ops[0].replace(/^A\) /,'')}` : 'Formalizar el cambio de alcance mediante ficha de cambio en el CDE'; };
  const entreg = a => ({SPI:'Informe técnico + cronograma actualizado', PPC:'Plan semanal Last Planner firmado', Riesgo:'Informe de mitigación + BCF cerrado', 'Falso verde':'Ficha de cambio aprobada'})[a.regla];
  const prevSpi = p => p.plazoPlan / Math.max(p.plazoPlan * 0.5, p.plazoReal - 14);
  const levant = L.filter(p => SUP[p.cui].desbloq), pend = L.filter(p => p.spi < G.spiUmbral).slice(0, 8);
  return `<h1>Acta Ejecutiva de ejercicio N.° 0${n} · Sesión ${esc(DOC.sesion)}</h1>
  <div class="psub" style="font-size:12px">Fecha: ${fd(CORTE)} · Alcance: ${esc(scopeName(sc))} · Secretaría Técnica PMO-BIM · Participan: ${[...new Set(L.map(p=>p.respCargo))].slice(0,6).join('; ')}; Supervisión; Logística (OEC).</div>
  <h2>1. Tabla de acuerdos vinculantes</h2>
  <table class="t"><thead><tr><th>ID</th><th>Acuerdo específico</th><th>Área responsable</th><th>Fecha perentoria</th><th>Entregable verificable en el CDE</th></tr></thead><tbody>
   ${A.map((a,i)=>{const p=byCui[a.cui];return `<tr><td>ACU-${String(i+1).padStart(2,'0')}</td><td><b>${esc(acuerdo(a))}</b><div class="psub">CUI ${p.cui} · ${esc(short(p.nombre,60))}</div></td><td>${area(a)}</td><td><b>${fd(a.limite)}</b></td><td>${entreg(a)}<div class="psub">CDE/02-SHARED/${p.cui}/ACU-${String(i+1).padStart(2,'0')}</div></td></tr>`;}).join('') || '<tr><td colspan="5">Sin alertas en el alcance.</td></tr>'}</tbody></table>
  <h2>2. Restricciones levantadas y pendientes</h2>
  <table class="t"><thead><tr><th>Estado</th><th>Inversión</th><th>Restricción</th><th>Impacto en la ruta crítica si no se resuelve</th></tr></thead><tbody>
   ${levant.map(p=>`<tr><td>${chip('Verde').replace('Verde','Levantada')}</td><td>${esc(short(p.nombre,55))}</td><td>${esc(SUP[p.cui].desbloq)}</td><td>Sin impacto: ${p.diasRecup} días recuperados</td></tr>`).join('')}
   ${pend.map(p=>`<tr><td>${chip('Rojo').replace('Rojo','Pendiente')}</td><td>${esc(short(p.nombre,55))}</td><td>${esc(p.hito)} (${esc(p.unidadRetiene)})</td><td><b>+${Math.round(p.tCola*0.5)} días</b> a la ruta crítica; término estimado ${fd(new Date(CORTE.getTime() + Math.round(p.plazoPlan*(1-p.fisico)/Math.max(p.spi,0.3) + p.tCola*0.5 + 5)*864e5))}</td></tr>`).join('')}
   ${!levant.length && !pend.length ? '<tr><td colspan="4" class="note">Sin restricciones registradas en el alcance.</td></tr>' : ''}</tbody></table>
  <h2>3. Validación técnica BIM / PMBOK</h2>
  <table class="t"><thead><tr><th>Inversión</th><th class="num">Interferencias resueltas</th><th class="num">Incidencias BCF cerradas</th><th class="num">SPI(t) anterior → actual</th><th class="num">CPI</th></tr></thead><tbody>
   ${L.map(p=>{const s=SUP[p.cui],c=s.clash;return `<tr><td>${esc(short(p.nombre,60))}</td><td class="num">${c?`${c[1]} / ${c[0]}`:'n.a. (LOD 200)'}</td><td class="num">${c?Math.round(c[1]*0.6):'—'}</td><td class="num">${f2(prevSpi(p))} → <b style="color:${SEMC[spiStatus(p.spi)]}">${f2(p.spi)}</b> (${p.spi-prevSpi(p)>=0?'+':''}${f2(p.spi-prevSpi(p))})</td><td class="num">${f2(p.cpi)}</td></tr>`;}).join('')}</tbody></table>
  <p style="margin-top:12px;font-size:12.5px"><b>Cláusula de escalamiento automático.</b> El incumplimiento de cualquier acuerdo en su fecha perentoria, sin entregable verificable publicado en el CDE, se escala automáticamente a la Gerencia General Regional al día hábil siguiente, con copia al Órgano de Control Institucional cuando la exposición supere S/ 1 M. La Secretaría Técnica registra el escalamiento en el tablero.</p>
  <p class="note">SPI(t) anterior estimado con el plazo real dos semanas antes del corte. BCF cerradas estimadas como 60% de las interferencias resueltas ${SIM}. Fuentes: ${srcLine()}.</p>`;
}

function docFicha(sc){
  const p = byCui[+sc] || byCui[9900010], s = SUP[p.cui], R = RISK[p.cui];
  const uso = {estudios:'GIS-BIM, modelo LOD 200 y Entorno Común de Datos', expedientes:'Modelado 3D federado, clash detection y metrados 5D', ejecucion:'Planificación 4D, Last Planner System y BCF', liquidacion:'Modelo As-Built LOD 500, COBie y expediente digital en el CDE'}[p.fase];
  const ahorro = s.clash ? p.ahorroClash : R.exp * R.p / 5 * 0.5, menosRet = p.retrabajo * 0.5;
  const pasos = {
    estudios:['Georreferenciar el predio y el área de influencia en GIS antes de la ficha técnica','Publicar en el CDE el acta de libre disponibilidad junto al modelo LOD 200','Revisar el EIR con la UF antes de la declaración de viabilidad'],
    expedientes:['Federar las especialidades en un modelo único y correr clash detection por hito','Absolver cada consulta como incidencia BCF con un plazo de 5 días','Validar metrados 5D contra el modelo antes de aprobar el expediente'],
    ejecucion:['Vincular el cronograma al modelo (4D) y revisar el Lookahead de 6 semanas','Medir el PPC cada semana y analizar las causas de incumplimiento','Formalizar todo cambio con ficha en el CDE antes de ejecutarlo'],
    liquidacion:['Exigir el As-Built LOD 500 y la data COBie como requisito de recepción','Conciliar SIAF e Invierte.pe desde el expediente digital del CDE','Registrar el Formato 09 de cierre en cuanto se apruebe la liquidación']}[p.fase];
  return `<h1>Ficha de Buena Práctica y Lección Aprendida</h1>
  <div class="psub" style="font-size:12px">${esc(p.nombre)} · CUI ${p.cui} · ${p.provincia} · Uso BIM: ${uso} · Gestión del Conocimiento PMO · ${fd(CORTE)}</div>
  <div class="grid g3" style="gap:10px;margin-top:12px">
   <div class="stat" style="border-top:4px solid var(--s1)"><div class="lbl">Soles ahorrados en adicionales</div><div class="val" style="color:var(--good-t)">${sm(ahorro)}</div><div class="sub">${s.clash?`${s.clash[1]} interferencias resueltas × S/ ${f0(G.costoClash)}`:'exposición evitada ponderada por probabilidad'}</div></div>
   <div class="stat" style="border-top:4px solid var(--s3)"><div class="lbl">Días ganados en cronograma</div><div class="val">${p.diasRecup} días</div><div class="sub">${pc(G.redCola)} del tiempo en cola (${p.tCola} d)</div></div>
   <div class="stat" style="border-top:4px solid var(--s2)"><div class="lbl">Mejora en calidad</div><div class="val">${pc(p.retrabajo)} → ${pc(menosRet)}</div><div class="sub">tasa de retrabajo de entregables</div></div></div>
  <h2><span class="pill-tag">Problema</span>1. El reto inicial</h2><p>${esc(p.justificacion)} La bitácora advertía: «${esc(p.bitacora.split('Semana 3:')[1].trim())}» El riesgo principal (severidad ${p.sev}) era: ${esc(R.r.toLowerCase())}.</p>
  <h2><span class="pill-tag">Intervención</span>2. La solución innovadora PMO-BIM-Ágil</h2><p>${esc(R.mit)}. Se complementó con ${p.fase==='ejecucion'?'el Last Planner System (PPC semanal y análisis de restricciones)':'el Entorno Común de Datos (ISO 19650) para que cada consulta y entregable tenga dueño, plazo y versión'}, y con un seguimiento semanal en el tablero PMO con alertas tempranas.</p>
  <h2><span class="pill-tag">Impacto</span>3. Resultados medibles</h2><ul><li><b>${sm(ahorro)}</b> en prestaciones adicionales evitadas.</li><li><b>${p.diasRecup} días</b> ganados en el cronograma al reducir la espera en ${esc(p.unidadRetiene)}.</li><li>Calidad: retrabajo de ${pc(p.retrabajo)} a ${pc(menosRet)}; EIR al ${s.eir}%.</li></ul>
  <h2><span class="pill-tag">Replicabilidad</span>4. Regla de replicabilidad (3 pasos)</h2><ol>${pasos.map(x=>`<li>${x}.</li>`).join('')}</ol>
  <p class="note">Resultados proyectados con los supuestos PMO ${SIM}; validar con evidencia del CDE y SIAF antes de difundir.</p>`;
}

const PROMPTS = {
 brief:'Actúa como Director de la PMO-EGP del Gobierno Regional de Huánuco. Redacta un Reporte Ejecutivo de una sola página dirigido al Gobernador Regional y al Gerente General sobre [ALCANCE], estructurado estrictamente en cuatro bloques: (1) Semáforo de Impacto y Valor Público; (2) Cuellos de Botella Críticos (máximo 3 alertas tempranas con impacto económico cuantificado); (3) Decisiones Requeridas de Alta Dirección (opciones concretas con fecha límite); y (4) Compromisos y Responsables. Usa lenguaje ejecutivo, directo, priorizando cifras verificables de SIAF, INFOBRAS y el CDE.',
 acta:'Actúa como Secretario Técnico de la PMO-BIM del GORE Huánuco. Redacta el Acta Ejecutiva de la sesión [SESION] sobre [ALCANCE] enfocada en trazabilidad y rendición de cuentas: (1) Tabla de Acuerdos Vinculantes (ID, acuerdo, área responsable —UF, UEI, Obras, Supervisión o Logística—, fecha perentoria y entregable verificable en el CDE); (2) Restricciones Levantadas y Pendientes con impacto en la ruta crítica; (3) Validación Técnica BIM/PMBOK (interferencias resueltas, BCF cerradas, variaciones de SPI/CPI). Cierra con una cláusula de escalamiento automático a Gerencia General.',
 ficha:'Actúa como Especialista en Gestión del Conocimiento e Innovación Pública de la PMO del GORE Huánuco. Transforma la experiencia de [ALCANCE] en una Ficha de Buena Práctica y Lección Aprendida en formato Problema – Intervención – Impacto: (1) El Reto Inicial; (2) La Solución Innovadora PMO-BIM-Ágil; (3) Resultados Medibles (soles, días, calidad); (4) Regla de Replicabilidad (3 pasos concretos).'
};
function renderDocumentos(){
  if(DOC.tipo === 'ficha' && !/^\d+$/.test(DOC.scope)) DOC.scope = '9900010';
  DOC.html = '<p class="note"><b>Ejercicio académico con inversiones ficticias. No es un documento del Gobierno Regional de Huánuco.</b></p>' + (DOC.tipo === 'brief' ? docBrief(DOC.scope) : DOC.tipo === 'acta' ? docActa(DOC.scope) : docFicha(DOC.scope));
  const scopes = (DOC.tipo === 'ficha' ? [] : [['cartera','Toda la cartera'], ...Object.entries(FASES).map(([k,f])=>['f:'+k,'Fase: '+f.nombre])]).concat(P.map(p=>[String(p.cui), short(p.nombre,52)]));
  $('#v-documentos').innerHTML = `
  <div class="sec-head"><h2>Reportes de Alta Dirección</h2><p>Generadores automáticos que aplican las instrucciones 11, 12 y 13: <b>One-Page Decision Brief</b> para el Gobernador y el Gerente General, <b>Acta Ejecutiva</b> de sesiones ICE / Lookahead / Comité de Inversiones con acuerdos vinculantes, y <b>Ficha de Buena Práctica</b> en formato Problema – Intervención – Impacto. Se alimentan de los datos y alertas del tablero.</p></div>
  <div class="card" style="margin-bottom:14px"><div class="form-row">
   <div class="fld">Documento<select id="docTipo"><option value="brief">11 · One-Page Decision Brief</option><option value="acta" ${DOC.tipo==='acta'?'selected':''}>12 · Acta Ejecutiva de sesión</option><option value="ficha" ${DOC.tipo==='ficha'?'selected':''}>13 · Ficha de Buena Práctica</option></select></div>
   <div class="fld">Alcance<select id="docScope">${scopes.map(([k,n])=>`<option value="${k}" ${DOC.scope===k?'selected':''}>${esc(n)}</option>`).join('')}</select></div>
   ${DOC.tipo==='acta'?`<div class="fld">Sesión<select id="docSes">${['ICE','Lookahead','Comité de Inversiones'].map(s=>`<option ${DOC.sesion===s?'selected':''}>${s}</option>`).join('')}</select></div>`:''}
   <button class="btn pri" onclick="printDoc()">⎙ Exportar Reporte Ejecutivo (1-Click Print)</button><button class="btn" id="docCopy">Copiar texto</button><button class="btn" id="docPrompt" ${tAttr('Copia la instrucción con los datos del alcance en JSON, para usarla con el LLM corporativo')}>Copiar prompt + datos para IA</button></div></div>
  <div class="doc" id="docBody">${DOC.html}</div>`;
  $('#docTipo').onchange = e => { DOC.tipo = e.target.value; renderDocumentos(); };
  $('#docScope').onchange = e => { DOC.scope = e.target.value; renderDocumentos(); };
  if($('#docSes')) $('#docSes').onchange = e => { DOC.sesion = e.target.value; renderDocumentos(); };
  $('#docCopy').onclick = () => copyTxt($('#docBody').innerText, $('#docCopy'));
  $('#docPrompt').onclick = () => {
    const L = scopeList(DOC.scope).map(p => ({cui:p.cui, nombre:p.nombre, etapa:p.etapa, spi:+p.spi.toFixed(2), cpi:p.cpi&&+p.cpi.toFixed(2), fisico:p.fisico, financiero:p.financiero, poblacion:p.pob, monto_soles_M:p.monto, cuello:p.subproceso+' – '+p.unidadRetiene, bitacora:p.bitacora, riesgo:RISK[p.cui].r, severidad:p.sev}));
    const pr = PROMPTS[DOC.tipo].replace('[ALCANCE]', scopeName(DOC.scope)).replace('[SESION]', DOC.sesion);
    copyTxt(pr + '\n\nDATOS (tablero PMO, corte ' + fd(CORTE) + '):\n' + JSON.stringify({proyectos:L, alertas:ALERTS.filter(a=>L.some(x=>x.cui===a.cui)).map(a=>({cui:a.cui,regla:a.regla,alerta:a.ttl,limite:fd(a.limite),responsable:a.resp}))}, null, 1), $('#docPrompt'));
  };
  bindTips($('#v-documentos'));
}
function copyTxt(t, btn){ navigator.clipboard.writeText(t).then(() => { const o = btn.textContent; btn.textContent = '✓ Copiado'; setTimeout(() => btn.textContent = o, 1400); }).catch(() => alertless(t)); }
function alertless(t){ const w = window.open('', '_blank'); if(w){ w.document.write('<pre style="white-space:pre-wrap">' + esc(t) + '</pre>'); } }

/* =====================================================================
   14. TRAZABILIDAD CON SISTEMAS DEL ESTADO + SUPUESTOS EDITABLES
   ===================================================================== */
function sha256(ascii){
  const rr = (v,a) => (v>>>a)|(v<<(32-a)); let r = '', w = [], H = [], K = [];
  const str = unescape(encodeURIComponent(ascii)), L = str.length * 8;
  let c = 2; const isP = {}; for(let n = 0; n < 64; c++){ if(!isP[c]){ for(let i = 0; i < 313; i += c) isP[i] = c; H[n] = (Math.pow(c,.5)*4294967296)|0; K[n++] = (Math.pow(c,1/3)*4294967296)|0; } }
  H = H.slice(0,8); let s = str + '\x80'; while(s.length % 64 - 56) s += '\x00';
  for(let i = 0; i < s.length; i++){ const j = s.charCodeAt(i); w[i>>2] |= j << ((3 - i) % 4) * 8; }
  w[w.length] = (L / 4294967296)|0; w[w.length] = L;
  for(let j = 0; j < w.length;){ const W = w.slice(j, j += 16), oH = H.slice(0); H = H.slice(0,8);
    for(let i = 0; i < 64; i++){ const w15 = W[i-15], w2 = W[i-2], a = H[0], e = H[4];
      const t1 = H[7] + (rr(e,6)^rr(e,11)^rr(e,25)) + ((e&H[5])^(~e&H[6])) + K[i] + (W[i] = i < 16 ? W[i] : (W[i-16] + (rr(w15,7)^rr(w15,18)^(w15>>>3)) + W[i-7] + (rr(w2,17)^rr(w2,19)^(w2>>>10)))|0);
      const t2 = (rr(a,2)^rr(a,13)^rr(a,22)) + ((a&H[1])^(a&H[2])^(H[1]&H[2]));
      H = [(t1+t2)|0].concat(H); H[4] = (H[4]+t1)|0; H.length = 8; }
    for(let i = 0; i < 8; i++) H[i] = (H[i] + oH[i])|0; }
  for(let i = 0; i < 8; i++) for(let j = 3; j + 1; j--){ const b = (H[i] >> (j*8)) & 255; r += (b < 16 ? '0' : '') + b.toString(16); }
  return r;
}
const ts = (d, h, m) => { const x = new Date(CORTE); x.setDate(x.getDate() + d); x.setHours(h, m, 0, 0); return x; };
const fdt = d => d.toLocaleDateString('es-PE',{day:'2-digit',month:'2-digit'}) + ' ' + d.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'});
const SOURCES = [
 {corto:'SIAF', nombre:'SIAF-SP (MEF) · avance financiero devengado', ts:ts(0,6,0), ok:true, desc:'Devengado acumulado por CUI → avance financiero', campo:p=>pc(p.financiero)},
 {corto:'INFOBRAS', nombre:'INFOBRAS (Contraloría) · estado situacional de obras', ts:ts(-1,18,30), ok:true, desc:'Avance físico valorizado y estado de obra', campo:p=>p.fase==='ejecucion'?(p.cui===9900008?'En ejecución · frente paralizado':'En ejecución') + ' · ' + pc(p.fisico):p.fase==='liquidacion'?'Culminada · sin liquidar':'No aplica'},
 {corto:'Invierte.pe', nombre:'Invierte.pe / SSI · Banco de Inversiones', ts:ts(0,5,45), ok:true, desc:'Fase registrada y formatos (07-A, 08, 12-B, 09)', campo:p=>({estudios:p.etapa==='Preinversión'?'Formulación (F07-A)':'Viable · ET en registro (F08)',expedientes:'ET en registro (F08-A)',ejecucion:'Ejecución · F12-B al día',liquidacion:'Cierre pendiente (F09)'})[p.fase]},
 {corto:'CDE ISO 19650', nombre:'Entorno Común de Datos · entregables aprobados', ts:ts(0,8,55), ok:true, desc:'Contenedores WIP / Compartido / Publicado / Archivo', campo:p=>{const c=SUP[p.cui].cde;return `${c[0]} WIP · ${c[1]} Comp. · <b>${c[2]} Publ.</b> · ${c[3]} Arch.`;}}
];
let HASH = '', HASH0 = '', SRC_HASH = [];
function computeHash(){
  const payload = JSON.stringify({p:P.map(({xy,lonlat,...r}) => ({...r, sup:SUP[r.cui], risk:RISK[r.cui]})), k:DATA.kpis, g:G});
  HASH = sha256(payload);
  SRC_HASH = SOURCES.map(s => sha256(s.corto + '|' + P.map(p => p.cui + ':' + String(s.campo(p))).join('|')));
  return HASH;
}
function resetSupuestos(){
  Object.assign(G, G_DEFAULT);
  P.forEach(p => { SUP[p.cui] = JSON.parse(JSON.stringify(SUP_DEFAULT[p.cui])); RISK[p.cui] = JSON.parse(JSON.stringify(RISK_DEFAULT[p.cui])); });
  refresh();
}
function renderTraza(){
  $('#v-trazabilidad').innerHTML = `
  <div class="sec-head"><h2>Trazabilidad con sistemas del Estado y supuestos del tablero</h2><p>Indicadores de sincronización con SIAF, INFOBRAS, Invierte.pe/SSI y el CDE (ISO 19650), con fecha de última actualización y sello de integridad, para que el tablero sea la única fuente de verdad ante Contraloría, el MEF y la rendición de cuentas pública.</p>
   <div class="acts"><button class="btn" id="btnVerif">✔ Verificar integridad</button><button class="btn pri" id="btnSync">↻ Sincronizar (demostración)</button></div></div>
  <div class="quote" style="margin-bottom:14px;border-left-color:var(--warn)"><b>Modo demostración.</b> Este archivo no está conectado a las API del MEF, la Contraloría ni al CDE: las marcas de tiempo y estados de conexión son simulados. El sello SHA-256 sí se calcula en el navegador sobre los datos embebidos y permite comprobar que ninguna cifra fue alterada después de emitir el reporte.</div>
  <div class="grid g4" style="margin-bottom:16px">${SOURCES.map((s,i)=>`<div class="stat"><div class="lbl"><span class="dot" style="background:${s.ok?'var(--good)':'var(--warn)'}"></span> ${s.nombre}</div><div class="val" style="font-size:18px">${fdt(s.ts)}</div><div class="sub">${s.desc}</div><div class="note" id="sh-${i}" style="font-family:ui-monospace,Consolas,monospace">sello ${SRC_HASH[i].slice(0,24)}…</div></div>`).join('')}</div>
  <div class="card" style="margin-bottom:16px"><h3>Matriz de trazabilidad por inversión</h3><p class="hint">Un solo registro por CUI vincula avance financiero (SIAF), estado situacional (INFOBRAS), fase en Invierte.pe y entregables del CDE: se elimina el reporte manual duplicado.</p><div class="tbl-wrap"><table class="t"><thead><tr><th>CUI / proyecto</th>${SOURCES.map(s=>`<th>${s.corto}</th>`).join('')}<th>Consistencia</th></tr></thead><tbody>
   ${P.map(p=>`<tr><td><b>${p.cui}</b><div class="psub">${esc(short(p.nombre,50))}</div></td>${SOURCES.map(s=>`<td>${s.campo(p)}</td>`).join('')}<td>${Math.abs(p.brecha)>0.3?'<span class="chip amarillo">Revisar brecha físico-financiera</span>':'<span class="chip verde">✓ Conciliado</span>'}</td></tr>`).join('')}</tbody></table></div>
   <div class="note" id="hashOut" style="font-family:ui-monospace,Consolas,monospace">Sello global SHA-256: ${HASH}</div></div>
  <div class="card"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><h3>Supuestos editables ${SIM}</h3><p class="hint">Datos que no figuran en la PDP. Al modificarlos se recalculan el monitor, las fases, las alertas y los reportes (el sello de integridad cambia).</p></div><button class="btn sm" id="btnResetSup">↺ Restaurar valores por defecto</button></div>
   <div class="form-row">${[['costoClash','S/ por interferencia evitada',500],['redCola','Reducción de cola con CDE (0–1)',0.05],['umbralAdic','Umbral de adicionales (0–1)',0.01],['spiUmbral','Umbral SPI(t) de alerta',0.01],['ppcUmbral','Umbral PPC (0–1)',0.01],['sevUmbral','Umbral de severidad',1]].map(([k,l,st])=>`<label class="fld">${l}<input type="number" step="${st}" value="${G[k]}" data-g="${k}"></label>`).join('')}</div>
   <div class="tbl-wrap"><table class="t"><thead><tr><th>CUI / proyecto</th><th class="num">Monto (S/ M)</th><th class="num">Población</th><th class="num">Madurez BIM (0–3)</th><th class="num">EIR %</th><th class="num">Prob. riesgo</th><th class="num">Impacto riesgo</th></tr></thead><tbody>
   ${P.map(p=>`<tr><td><b>${p.cui}</b> <span class="psub">${esc(short(p.nombre,48))}</span></td><td class="num"><input class="edit" type="number" step="0.5" value="${SUP[p.cui].monto}" data-c="${p.cui}" data-f="monto"></td><td class="num"><input class="edit" type="number" step="100" value="${SUP[p.cui].pob}" data-c="${p.cui}" data-f="pob"></td><td class="num"><input class="edit" type="number" step="0.1" min="0" max="3" value="${SUP[p.cui].madurez}" data-c="${p.cui}" data-f="madurez"></td><td class="num"><input class="edit" type="number" step="1" value="${SUP[p.cui].eir}" data-c="${p.cui}" data-f="eir"></td><td class="num"><input class="edit" type="number" min="1" max="5" value="${RISK[p.cui].p}" data-c="${p.cui}" data-f="rp"></td><td class="num"><input class="edit" type="number" min="1" max="5" value="${RISK[p.cui].i}" data-c="${p.cui}" data-f="ri"></td></tr>`).join('')}</tbody></table></div></div>`;
  $('#btnVerif').onclick = () => { const h = HASH; computeHash(); $('#hashOut').innerHTML = `Sello global SHA-256: ${HASH}<br>${h === HASH ? '✔ Integridad verificada: los datos coinciden con el sello emitido.' : '✖ Los datos cambiaron.'} Sello al abrir el archivo: ${HASH0.slice(0,24)}… ${HASH0 === HASH ? '(sin cambios)' : '(modificado por supuestos editados)'}`; };
  $('#btnSync').onclick = () => { const now = new Date(); SOURCES.forEach((s,i) => s.ts = new Date(now.getTime() - i*60000)); computeHash(); renderHeader(); renderTraza(); };
  $('#btnResetSup').onclick = resetSupuestos;
  $('#v-trazabilidad').querySelectorAll('input[data-g]').forEach(inp => inp.onchange = () => { G[inp.dataset.g] = +inp.value; refresh('trazabilidad'); });
  $('#v-trazabilidad').querySelectorAll('input[data-c]').forEach(inp => inp.onchange = () => { const c = +inp.dataset.c, f = inp.dataset.f, v = +inp.value;
    if(f === 'rp') RISK[c].p = Math.max(1, Math.min(5, v)); else if(f === 'ri') RISK[c].i = Math.max(1, Math.min(5, v)); else SUP[c][f] = v; refresh('trazabilidad'); });
}

/* =====================================================================
   15. VISOR LIGERO 3D (motor propio en canvas, sin dependencias)
   ===================================================================== */
const Viewer3D = (() => {
  let cv, ctx, boxes = [], marks = [], cam, raf = 0, tour = false, last = 0, curProj = null;
  const B = (x,y,z,w,h,d,c) => boxes.push({x,y,z,w,h,d,c});
  function model(tipo, s){
    boxes = []; marks = [];
    B(-38,-0.6,-30,76,0.6,60,'#d7e6c8');
    if(tipo === 'edificio'){ B(-16,0,-7,32,7.2,12,'#ece5d6'); B(-16,0,5,11,7.2,15,'#e6dccb'); B(-16.5,7.2,-7.5,33,0.5,13,'#b9472f'); B(-16.5,7.2,5,12,0.5,15.5,'#b9472f'); B(0,0,9,14,0.15,10,'#9aa3ad'); for(let i=0;i<6;i++) B(-14+i*5,2.4,-7.05,2.6,1.6,0.1,'#7fb3e6'); }
    if(tipo === 'salud'){ B(-20,0,-9,40,11,16,'#f3f3f3'); B(8,0,7,12,7.5,14,'#ececec'); B(-20,11,-9,40,0.4,16,'#c9ced6'); B(-16,11.4,-3,30,1,1.2,'#257de0'); B(-16,11.4,-0.5,30,1,1.2,'#f47230'); B(-16,11.4,2,30,0.7,0.7,'#00b894'); B(-6,11.4,-7,4,2.5,4,'#9aa3ad'); for(let f=0;f<3;f++) for(let i=0;i<8;i++) B(-18+i*4.8,1.2+f*3.4,-9.05,3,1.6,0.1,'#7fb3e6'); B(14,0,-20,6,0.1,6,'#e0e0e0'); }
    if(tipo === 'puente'){ B(-38,0.02,-7,76,0.3,14,'#7fb3e6'); B(-26,0,-5,7,7,10,'#b8b2a7'); B(19,0,-5,7,7,10,'#b8b2a7'); B(-3,-0.5,-2.5,6,7.5,5,'#a8a196'); B(-26,7,-4.5,52,1.3,9,'#c7c7c7'); B(-26,8.3,-4.5,52,1,0.4,'#7a7a7a'); B(-26,8.3,4.1,52,1,0.4,'#7a7a7a'); B(-8,0,7,0.7,15,0.7,'#555'); B(10,0,7,0.7,15,0.7,'#555'); B(-8.5,14,7.2,19,0.25,0.25,'#333'); B(-40,0,-6,14,0.4,12,'#8d8d8d'); B(26,0,-6,19,0.4,12,'#8d8d8d'); }
    if(tipo === 'carretera'){ for(let i=0;i<16;i++){ const x=-44+i*5.6, z=7*Math.sin(i/2.6); B(x,0,z-3.5,5.8,0.35,7,'#6b6b6b'); B(x+1.5,0.36,z-0.15,2.5,0.05,0.3,'#f2a600'); B(x,0,z-4.3,5.8,0.6,0.8,'#a9a39a'); } B(-30,0,-30,22,9,14,'#b7a98f'); B(10,0,16,26,6,16,'#a7b98f'); B(-12,0,18,12,4,10,'#b7a98f'); }
    if(tipo === 'canal'){ for(let i=0;i<14;i++){ const x=-42+i*6, z=5*Math.sin(i/3); B(x,0,z-2.5,6.1,0.4,5,'#a8a196'); B(x,0.4,z-2.5,6.1,2,0.5,'#b8b2a7'); B(x,0.4,z+2,6.1,2,0.5,'#b8b2a7'); B(x,0.4,z-2,6.1,1.2,4,'#7fb3e6'); } B(-46,0,-6,6,5,12,'#9aa3ad'); B(-20,0,-25,30,8,12,'#a7b98f'); }
    if(tipo === 'defensa'){ B(-38,0.02,-30,76,0.3,22,'#7fb3e6'); for(let i=0;i<15;i++){ B(-44+i*6,0,-8.5,5.8,1.6,3,'#8d8d8d'); B(-44+i*6,1.6,-7,5.8,1.4,2.5,'#9d9d9d'); B(-44+i*6,3,-5.8,5.8,1.2,2,'#adadad'); } B(-44,0,-5,88,4.2,4,'#b7a98f'); B(-20,0,6,10,4,8,'#e6dccb'); B(4,0,8,8,3.5,7,'#e6dccb'); }
    if(tipo === 'torre'){ [[-20,-8],[2,6],[22,-6]].forEach(([x,z],k)=>{ B(x-1.6,0,z-1.6,3.2,0.6,3.2,'#9aa3ad'); B(x-0.5,0.6,z-0.5,1,26-k*3,1,'#c0392b'); for(let h=3;h<24-k*3;h+=4) B(x-1.3,h,z-1.3,2.6,0.3,2.6,'#e0e0e0'); B(x+0.5,22-k*3,z-0.8,1.2,1.6,1.6,'#f3f3f3'); }); B(-20,8,-8,22,0.15,0.15,'#333'); B(2,8,6,20,0.15,0.15,'#333'); B(-8,0,10,8,3,6,'#e6dccb'); }
    if(tipo === 'losa'){ B(-15,0,-9,30,0.3,18,'#2f8f5b'); B(-12,0.31,-6,24,0.04,0.2,'#fff'); B(-12,0.31,5.8,24,0.04,0.2,'#fff'); B(-0.1,0.31,-6,0.2,0.04,12,'#fff'); B(-12,0.31,-6,0.2,0.04,12,'#fff'); B(11.8,0.31,-6,0.2,0.04,12,'#fff'); B(-18,0,-12,36,2.4,0.4,'#e6dccb'); B(-18,0,11.6,36,2.4,0.4,'#e6dccb'); B(-18,0,-12,0.4,2.4,24,'#e6dccb'); B(17.6,0,-12,0.4,2.4,24,'#e6dccb'); B(-12.2,0.3,-0.3,0.3,3.2,0.3,'#555'); B(11.9,0.3,-0.3,0.3,3.2,0.3,'#555'); }
    if(tipo === 'turismo'){ B(-30,0,-30,40,16,22,'#8f8a7c'); B(-24,16,-26,28,7,16,'#7f7a6c'); B(-14,0,-8.2,8,6,0.4,'#2b2b2b'); B(-12,0,-8,4,0.3,26,'#c8b48c'); B(2,0,6,14,0.3,10,'#c8b48c'); B(3,0,7,12,3.5,8,'#e6dccb'); B(2.5,3.5,6.5,13,0.5,9,'#6a4a2f'); B(18,0,-4,8,0.3,8,'#c8b48c'); }
    const n = Math.min(6, s.clash ? s.clash[2] : 0);
    for(let k = 0; k < n; k++){ const b = boxes[1 + (k*3) % (boxes.length-1)]; marks.push([b.x + b.w*(0.25 + 0.5*((k*37)%10)/10), b.y + b.h + 0.8, b.z + b.d*0.5]); }
  }
  const lightV = (() => { const v = [0.45, 0.8, 0.35], l = Math.hypot(...v); return v.map(x => x/l); })();
  function shade(hex, f){ const n = parseInt(hex.slice(1),16); const r = (n>>16)&255, g = (n>>8)&255, b = n&255; return `rgb(${Math.min(255,r*f)|0},${Math.min(255,g*f)|0},${Math.min(255,b*f)|0})`; }
  function draw(){
    if(!ctx) return; const W = cv.width, H = cv.height; ctx.clearRect(0,0,W,H);
    const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), F = H * 1.15;
    const rot = (x,y,z) => { const x1 = x*cy - z*sy, z1 = x*sy + z*cy; return [x1, y*cp + z1*sp, -y*sp + z1*cp]; };
    const tr = (x,y,z) => { const v = rot(x - cam.tx, y - cam.ty, z - cam.tz); const z2 = v[2] + cam.dist; return [W/2 + v[0]*F/z2, H/2 - v[1]*F/z2, z2, v[0], v[1]]; };
    const faces = [];
    boxes.forEach(b => {
      const X = [b.x, b.x+b.w], Y = [b.y, b.y+b.h], Z = [b.z, b.z+b.d];
      const fs = [[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,-1]],[[0,0,1],[0,1,1],[1,1,1],[1,0,1],[0,0,1]],[[0,0,0],[0,1,0],[0,1,1],[0,0,1],[-1,0,0]],[[1,0,0],[1,0,1],[1,1,1],[1,1,0],[1,0,0]],[[0,1,0],[1,1,0],[1,1,1],[0,1,1],[0,1,0]],[[0,0,0],[0,0,1],[1,0,1],[1,0,0],[0,-1,0]]];
      fs.forEach(f => { const nrm = f[4]; const pts = f.slice(0,4).map(([i,j,k]) => tr(X[i],Y[j],Z[k]));
        if(pts.some(p => p[2] < 1)) return;
        const nv = rot(nrm[0], nrm[1], nrm[2]), cxv = (pts[0][3]+pts[2][3])/2, cyv = (pts[0][4]+pts[2][4])/2, czv = (pts[0][2]+pts[2][2])/2;
        if(nv[0]*cxv + nv[1]*cyv + nv[2]*czv >= 0) return;
        const lit = 0.62 + 0.42*Math.max(0, nrm[0]*lightV[0] + nrm[1]*lightV[1] + nrm[2]*lightV[2]);
        faces.push({pts, z: (pts[0][2]+pts[1][2]+pts[2][2]+pts[3][2])/4, col: shade(b.c, lit), flat: b.h <= 0.65 && b.w*b.d > 60, y: b.y + b.h}); });
    });
    faces.sort((a,b) => (a.flat !== b.flat) ? (a.flat ? -1 : 1) : a.flat ? a.y - b.y : b.z - a.z);
    faces.forEach(f => { ctx.beginPath(); f.pts.forEach((p,i) => i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fillStyle = f.col; ctx.fill(); ctx.strokeStyle = 'rgba(30,40,60,.18)'; ctx.lineWidth = 1; ctx.stroke(); });
    const pulse = 0.5 + 0.5*Math.sin(performance.now()/300);
    marks.forEach(m => { const p = tr(...m); if(p[2] < 1) return; const r = Math.max(5, 260/p[2]);
      ctx.beginPath(); ctx.arc(p[0],p[1], r*(1.6+pulse*0.6), 0, 7); ctx.fillStyle = 'rgba(220,60,61,.18)'; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0],p[1], r, 0, 7); ctx.fillStyle = '#dc3c3d'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(r*1.2)}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('!', p[0], p[1] + r*0.42); ctx.textAlign = 'left'; });
  }
  function loop(t){ if(tour && last){ cam.yaw += (t - last) * 0.00035; } last = t; draw(); raf = requestAnimationFrame(loop); }
  function reset(){ cam = {yaw:-0.75, pitch:0.55, dist:72, tx:0, ty:3, tz:0}; }
  function topView(){ cam = {yaw:0, pitch:1.38, dist:78, tx:0, ty:2, tz:0}; }
  function start(canvas, p, s){
    stop(); cv = canvas; ctx = cv.getContext('2d'); curProj = p;
    const r = cv.getBoundingClientRect(); cv.width = Math.max(300, r.width) * (devicePixelRatio||1); cv.height = Math.max(240, r.height) * (devicePixelRatio||1);
    model(s.tipo, s); reset(); tour = false; last = 0;
    let drag = null;
    cv.onpointerdown = e => { drag = [e.clientX, e.clientY, cam.yaw, cam.pitch]; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; };
    cv.onpointermove = e => { if(!drag) return; cam.yaw = drag[2] + (e.clientX - drag[0]) * 0.008; cam.pitch = Math.max(0.08, Math.min(1.42, drag[3] + (e.clientY - drag[1]) * 0.006)); };
    cv.onpointerup = () => { drag = null; cv.style.cursor = 'grab'; };
    cv.onwheel = e => { e.preventDefault(); cam.dist = Math.max(25, Math.min(200, cam.dist * (e.deltaY > 0 ? 1.08 : 0.93))); };
    $('#v3dPlay').onclick = () => { tour = !tour; $('#v3dPlay').textContent = tour ? 'Pausa ❚❚' : 'Recorrido ▶'; };
    $('#v3dTop').onclick = topView;
    $('#v3dReset').onclick = reset;
    $('#v3dSnap').onclick = () => { const a = document.createElement('a'); a.href = snapshot(s, cam); a.download = `modelo_3d_CUI_${curProj.cui}.png`; a.click(); };
    raf = requestAnimationFrame(loop);
  }
  function stop(){ cancelAnimationFrame(raf); raf = 0; ctx = null; }
  function snapshot(s, customCam){
    const c = document.createElement('canvas'); c.width = 900; c.height = 480;
    const keep = [cv, ctx, cam]; cv = c; ctx = c.getContext('2d'); model(s.tipo, s);
    cam = customCam ? {...customCam} : {yaw:-0.75, pitch:0.55, dist:72, tx:0, ty:3, tz:0};
    draw(); ctx.globalCompositeOperation = 'destination-over';
    const g = ctx.createLinearGradient(0,0,0,480); g.addColorStop(0,'#eef4fb'); g.addColorStop(1,'#dfe9f5');
    ctx.fillStyle = g; ctx.fillRect(0,0,900,480); ctx.globalCompositeOperation = 'source-over';
    const url = c.toDataURL('image/png'); [cv, ctx, cam] = keep; return url;
  }
  return {start, stop, snapshot};
})();

/* =====================================================================
   16. FICHAS EJECUTIVAS IMPRIMIBLES (A4 horizontal, 1-Click Print)
   ===================================================================== */
const EMB = `<svg viewBox="0 0 48 48" width="46" height="46"><rect x="1" y="1" width="46" height="46" rx="10" fill="#0e3d7e"/><path d="M6 36 L17 18 L24 28 L31 14 L42 36 Z" fill="#fff"/><path d="M6 36 L42 36" stroke="#84b9f3" stroke-width="3"/><circle cx="35" cy="11" r="3.5" fill="#f2a600"/></svg>`;
let docSeq = 0;
function prHead(title, sub){
  docSeq++;
  return `<div class="phd">${EMB}<div><h1>${title}</h1><p>Ejercicio académico con inversiones ficticias · No es información oficial${sub ? ' · ' + sub : ''}</p></div>
  <div class="rt">Ejercicio PMO-RE-${String(docSeq).padStart(3,'0')}<br>Corte: ${fd(CORTE)} · Emitido: ${fdt(new Date())}<br>Elaborado por: <b>Ing. Juan Sebastian Trujillo Zevallos</b><br>Facilitador: <b>Ing. Lenin Marquez</b></div></div>`;
}
function prSign(){
  return `<div class="sign"><div class="s"><svg viewBox="0 0 220 46" width="180" height="32"><path d="M8 34 C 24 6, 34 6, 38 30 S 56 40, 64 18 S 82 4, 88 26 C 92 38, 104 36, 112 20 C 118 10, 126 12, 128 26 C 130 36, 146 34, 160 22 C 170 14, 186 16, 210 24" fill="none" stroke="#0e3d7e" stroke-width="2.2" stroke-linecap="round"/></svg><br>Ing. Juan Sebastian Trujillo Zevallos<br>Elaborado por · PMO-BIM (firma digitalizada)</div>
   <div class="s"><div style="height:32px"></div>V°B° Gerente de línea<br>(Infraestructura / Estudios / Supervisión)</div>
   <div class="stamp">SELLO DE INTEGRIDAD PMO-EGP · SHA-256<br>${HASH.slice(0,32)}<br>${HASH.slice(32)}<br>Datos ficticios de un ejercicio académico</div></div>`;
}
const prFoot = t => `<div class="ft"><span>${t}</span><span>Ejercicio académico · Curso BIM GORE Huánuco 2026 · Fuente base: PDP-GOREHCO-CUR4-MAT-BIM-M03-M04-001.xlsx · Valores marcados como supuesto son referenciales</span></div>`;
const semDot = s => `<span class="sem" style="background:${SEMHEX[s]}"></span>${s}`;
function kpiBox(l, v, s){ return `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s||''}</div></div>`; }
function recsFor(L, n = 4){ return topIssues(L, n).map(a => { const R = RISK[a.cui]; return `<li><b>${esc(R.dec)}</b> (${esc(short(byCui[a.cui].nombre,45))}): ${esc(R.ops[0].replace(/^A\) /,''))}. Responsable: ${esc(a.resp)}. Plazo: ${fd(a.limite)}.</li>`; }).join('') || '<li>Sin recomendaciones críticas pendientes.</li>'; }
function alertTable(A){ return `<table><tr><th>Regla</th><th>CUI</th><th>Alerta</th><th>Plazo máx.</th><th>Responsable</th></tr>${A.length ? A.map(a=>`<tr><td>${a.regla}</td><td>${a.cui}</td><td>${esc(a.ttl)}</td><td>${fd(a.limite)} (${a.dias} d.h.)</td><td>${esc(a.resp)}</td></tr>`).join('') : '<tr><td colspan="5">Sin alertas activas.</td></tr>'}</table>`; }
function doPrint(html){
  const pa = $('#printArea');
  if(pa.parentNode !== document.body) document.body.appendChild(pa);
  pa.innerHTML = html; document.body.classList.add('printing', 'pmo-printing');
  const done = () => { document.body.classList.remove('printing', 'pmo-printing'); pa.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 60);
}
function portfolioKpis(L){ const K = portfolio(L);
  return `<div class="pg pg6">${kpiBox('SPI(t) ponderado', `<span style="color:${SEMHEX[spiStatus(K.spi)]}">${f2(K.spi)}</span>`, `${L.filter(p=>p.spi<G.spiUmbral).length}/${L.length} bajo ${f2(G.spiUmbral)}`)}${kpiBox('CPI ponderado', f2(K.cpi), `Físico ${pc(K.fis)} · Financ. ${pc(K.fin)}`)}${kpiBox('Madurez BIM', f1(K.madurez)+' / 3', 'ISO 19650 (supuesto)')}${kpiBox('Ahorro Clash Detection', sm(K.ahorro), f0(K.resueltas)+' interferencias resueltas')}${kpiBox('Población beneficiada', f0(K.pob), f0(K.pobDesb)+' en proyectos desbloqueados')}${kpiBox('Días de paralización evitables', '−'+f0(K.dias), 'de '+f0(K.cola)+' días en cola')}</div>`; }
function printCartera(){
  const A = ALERTS.filter(a => a.nivel === 'rojo').sort((a,b)=>b.exp-a.exp).slice(0,4);
  doPrint(`<div class="pr">${prHead('Reporte Ejecutivo de Cartera PMO-BIM','12 inversiones Invierte.pe')}${portfolioKpis(P)}
   <h2>Semáforos críticos de la cartera</h2><table><tr><th>CUI</th><th>Inversión</th><th>Etapa</th><th>Reportado</th><th>Calculado</th><th>SPI(t)</th><th>CPI</th><th>Físico / Financ.</th><th>Desv. (d)</th><th>Riesgo (sev.)</th></tr>
   ${P.map(p=>`<tr><td>${p.cui}</td><td>${esc(short(p.nombre,62))}</td><td>${p.etapa}</td><td>${semDot(p.semaforo)}</td><td><b>${semDot(p.semCalc)}</b>${p.falsoVerde?' · falso verde':''}</td><td>${f2(p.spi)}</td><td>${f2(p.cpi)}</td><td>${pc(p.fisico)} / ${pc(p.financiero)}</td><td>${p.desviacion}</td><td>${p.sev}</td></tr>`).join('')}</table>
   <div class="pg pg2"><div><h2>Alertas tempranas de mayor exposición</h2>${alertTable(A)}</div><div><h2>Recomendaciones inmediatas</h2><ol class="rec">${recsFor(P,3)}</ol></div></div>
   ${prSign()}${prFoot('Reporte de cartera · A4 horizontal')}</div>`);
}
function printFase(k){
  const {L, stats} = faseMetrics(k), F = FASES[k], A = ALERTS.filter(a => byCui[a.cui].fase === k);
  const col = p => { const s = SUP[p.cui]; return k==='estudios' ? `Brecha ${s.cierreBrecha}% · Saneamiento ${s.saneo[1]}% · LOD200 ${s.lod200}%` : k==='expedientes' ? `Compat. 3D ${s.comp3d}% · Clash ${s.clash[1]}/${s.clash[0]} (${s.clash[2]} críticas) · Metrados 5D ${s.metrados}%` : k==='ejecucion' ? `PPC ${s.ppc.at(-1)}% · Adicionales ${pc(s.adic,1)} · 4D ${pc(s.av4d)}` : `As-Built ${s.asbuilt}% · COBie ${s.cobie}% · Saldo ${sm(s.saldo)}`; };
  doPrint(`<div class="pr">${prHead(`Reporte Ejecutivo · Fase ${F.n}: ${F.nombre}`, 'Dirigido a: ' + F.gerente)}${portfolioKpis(L)}
   <h2>Métricas especializadas de la fase</h2><div class="pg" style="grid-template-columns:repeat(5,1fr)">${stats.join('')}</div>
   <h2>Semáforos por inversión</h2><table><tr><th>CUI</th><th>Inversión</th><th>Calculado</th><th>SPI(t)</th><th>CPI</th><th>Métricas BIM de la fase</th><th>Cuello de botella</th></tr>${L.map(p=>`<tr><td>${p.cui}</td><td>${esc(short(p.nombre,60))}</td><td>${semDot(p.semCalc)}</td><td>${f2(p.spi)}</td><td>${f2(p.cpi)}</td><td>${col(p)}</td><td>${esc(p.subproceso)} · ${esc(p.unidadRetiene)} (${p.tCola} d)</td></tr>`).join('')}</table>
   <div class="pg pg2"><div><h2>Alertas tempranas (${A.length})</h2>${alertTable(A.slice(0,4))}</div><div><h2>Recomendaciones inmediatas</h2><ol class="rec">${recsFor(L,3)}</ol></div></div>
   ${prSign()}${prFoot('Sub-tablero de fase · A4 horizontal')}</div>`);
}
function printProject(cui){
  const p = byCui[cui], s = SUP[cui], R = RISK[cui], A = ALERTS.filter(a => a.cui === cui);
  const ppcOk = !s.ppc || !s.ppc.some((v,i)=>i>0 && v<G.ppcUmbral*100 && s.ppc[i-1]<G.ppcUmbral*100);
  const rules = [[`SPI(t) ≥ ${f2(G.spiUmbral)}`, p.spi >= G.spiUmbral, f2(p.spi)], [`PPC ≥ ${f0(G.ppcUmbral*100)}% (sin 2 semanas seguidas bajo umbral)`, ppcOk, s.ppc ? s.ppc.at(-1)+'%' : 'no aplica'], [`Severidad de riesgo < ${G.sevUmbral}`, p.sev < G.sevUmbral, p.sev], ['Semáforo reportado consistente', !p.falsoVerde && p.semaforo === p.semCalc, `${p.semaforo} vs ${p.semCalc}`]];
  const fm = {estudios:()=>`Cierre de brecha ${s.cierreBrecha}% · Saneamiento: ${s.saneo[0]} · Calidad LOD 200 ${s.lod200}%`, expedientes:()=>`Compatibilización 3D ${s.comp3d}% · Colisiones ${s.clash[1]}/${s.clash[0]} resueltas, ${s.clash[2]} críticas · Metrados 5D ${s.metrados}% · BCF abiertas ${s.bcf[0]} (${s.bcf[1]} d)`, ejecucion:()=>`PPC últimas semanas ${s.ppc.slice(-4).join('%, ')}% · Adicionales ${pc(s.adic,1)} · Avance 4D ${pc(s.av4d)}`, liquidacion:()=>`As-Built LOD 500 ${s.asbuilt}% · COBie/AIR ${s.cobie}% · Saldo por conciliar ${sm(s.saldo)} · Formato 09: ${s.f09}`}[p.fase]();
  const img = Viewer3D.snapshot(s);
  doPrint(`<div class="pr">${prHead('Ficha Ejecutiva de Proyecto', `CUI ${p.cui} · ${FASES[p.fase].nombre}`)}
   <div style="font-size:13px;font-weight:700;margin-bottom:5px">${esc(p.nombre)} <span style="font-weight:400;font-size:10.5px">· ${p.provincia} · ${p.organo} · ${p.etapa}</span></div>
   <div class="pg pg6">${kpiBox('Semáforo calculado', semDot(p.semCalc), 'reportado: ' + p.semaforo)}${kpiBox('SPI(t) / CPI', `${f2(p.spi)} / ${f2(p.cpi)}`, `plan ${p.plazoPlan} d · real ${p.plazoReal} d`)}${kpiBox('Avance físico / financiero', `${pc(p.fisico)} / ${pc(p.financiero)}`, `brecha ${pc(p.brecha)}`)}${kpiBox('Monto / población', sm(p.monto), f0(p.pob) + ' habitantes')}${kpiBox('Madurez BIM / EIR', `${f1(s.madurez)}/3 · ${s.eir}%`, s.lod)}${kpiBox('Ahorro BIM / días', sm(p.ahorroClash), `−${p.diasRecup} días en cola`)}</div>
   <div class="pg" style="grid-template-columns:1.05fr 1fr">
    <div><h2>Semáforos críticos</h2><table>${rules.map(([r,ok,v])=>`<tr><td>${ok?'<span class="sem" style="background:#0aac23"></span>Cumple':'<span class="sem" style="background:#dc3c3d"></span>No cumple'}</td><td>${r}</td><td><b>${v}</b></td></tr>`).join('')}</table>
     <h2>Métricas de fase</h2><p style="margin:2px 0">${fm}</p><p style="margin:2px 0"><b>Cuello de botella:</b> ${esc(p.subproceso)} en ${esc(p.unidadRetiene)}: ${p.tCola} días en cola de ${p.ciclo} (eficiencia ${pc(p.eficiencia)}).</p>
     <h2>Riesgo principal · severidad ${p.sev}</h2><p style="margin:2px 0">${esc(R.r)}. <b>Mitigación BIM:</b> ${esc(R.mit)}. Exposición: ${sm(R.exp)}.</p></div>
    <div><h2>Captura clave del modelo federado (esquemática)</h2><img src="${img}" style="width:100%;border:1px solid #cfd6df;border-radius:4px;max-height:148px;object-fit:cover">
     <h2>Recomendaciones inmediatas</h2><ol class="rec">${A.map(a=>`<li>${a.regla === 'Riesgo' ? `<b>${esc(R.dec)}</b>: ${esc(R.ops[0].replace(/^A\) /,''))}` : a.regla === 'PPC' ? '<b>Lookahead:</b> levantar restricciones y recuperar PPC ≥ 80%' : a.regla === 'SPI' ? `<b>Liberar ${esc(p.subproceso.toLowerCase())}</b> en ${esc(p.unidadRetiene)}` : '<b>Formalizar el cambio de alcance</b> en el CDE'} · ${esc(a.resp)} · hasta ${fd(a.limite)}</li>`).join('') || '<li>Mantener seguimiento semanal.</li>'}</ol></div></div>
   ${prSign()}${prFoot('Ficha ejecutiva de proyecto · A4 horizontal')}</div>`);
}
function printAlerts(){ doPrint(`<div class="pr">${prHead('Centro de Alertas Tempranas Predictivas', `${ALERTS.length} alertas`)}${alertTable(ALERTS)}${prSign()}${prFoot('Bandeja de alertas')}</div>`); }
function cloneView(id){ const n = $(id).cloneNode(true); n.querySelectorAll('.acts,button,input,select,.slider-row').forEach(x => x.remove()); return n.innerHTML; }
function printRiesgos(){ doPrint(`<div class="pr">${prHead('Riesgos BIM, exposición económica y ROI de la PMO','Dirigido a: Oficina de Planeamiento y Presupuesto')}<div style="zoom:.60">${cloneView('#v-riesgos')}</div>${prSign()}${prFoot('Riesgos y ROI')}</div>`); }
function printDespliegue(){ doPrint(`<div class="pr">${prHead('Plan de Acción de Difusión y Gestión del Cambio PMO-BIM','Despliegue institucional')}<div style="zoom:.62">${cloneView('#v-despliegue')}</div>${prSign()}${prFoot('Despliegue PMO-BIM')}</div>`); }
function printDoc(){ const t = {brief:'One-Page Decision Brief', acta:'Acta Ejecutiva de Sesión', ficha:'Ficha de Buena Práctica y Lección Aprendida'}[DOC.tipo];
  doPrint(`<div class="pr">${prHead(t, scopeName(DOC.scope))}<div style="zoom:${DOC.tipo==='acta'?.64:.68}">${DOC.html}</div>${prSign()}${prFoot(t)}</div>`); }

/* =====================================================================
   17. INICIO
   ===================================================================== */
function refresh(keep){
  derive(); ALERTS = alerts(); computeHash(); if(keep !== 'riesgos') runMC();
  renderHeader(); renderMonitor(); renderCartera(); Object.keys(FASES).forEach(renderFase); renderDespliegue(); renderRiesgos(); renderDifusion(); renderDocumentos();
  if(keep !== 'trazabilidad') renderTraza(); else {
    const h = $('#hashOut'); if(h) h.textContent = 'Sello global SHA-256: ' + HASH;
    SRC_HASH.forEach((sh, i) => { const el = $(`#sh-${i}`); if(el) el.textContent = 'sello ' + sh.slice(0,24) + '…'; });
  }
}
derive(); ALERTS = alerts(); HASH0 = computeHash(); runMC();
renderTabs(); refresh();
go(TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'cartera');

  Object.assign(window, {
    openProject, closeModal, closeDrawer, go, setFlyer, setDoc, csv,
    printCartera, printFase, printProject, printAlerts, printRiesgos, printDespliegue, printDoc
  });
}
