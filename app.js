'use strict';
/* MedStock El Punto — prototipo navegable de los 7 mockups del informe (Grupo GB).
   Plataforma web (Jefe de Bodega): 1 Panel general · 2 Mapa 2D de bodega · 3 Registro de insumo.
   App móvil (Operario): 4 Inicio · 5 Escaneo · 6 Salida FIFO · 7 Escaneo duplicado.
   Todo funciona en el navegador: los datos se guardan en localStorage, sin servidor. */

const DIAS_ALERTA = 60;   // RF4: se alerta cuando a un lote le quedan 60 días o menos
const HORA = 3600000;     // RNF2: respaldo automático cada 1 hora
const MAX_RESPALDOS = 24;
const K_DATOS = 'medstock-datos-v2', K_RESP = 'medstock-respaldos-v2';
const PASILLOS = { 1: 'Material descartable', 2: 'Insumos clínicos', 3: 'Instrumental quirúrgico' };

/* ---------- Utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoy = () => iso(new Date());
const masDias = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const aFecha = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const diasHasta = s => Math.round((aFecha(s) - aFecha(hoy())) / 864e5);
const fFecha = s => s.split('-').reverse().join('/');
const fHora = t => new Date(t).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fCuando = t => (iso(new Date(t)) === hoy() ? 'hoy ' : new Date(t).toLocaleDateString('es-CL') + ' ') + fHora(t);
const fechaLarga = () => { const s = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const ubic = l => `P${l.p} · E${l.e} · N${l.n}`;
const n0 = n => Number(n).toLocaleString('es-CL');
const plural = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`;
function hace(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `hace ${plural(s, 'segundo')}`;
  if (s < 3600) return `hace ${plural(Math.round(s / 60), 'minuto')}`;
  if (s < 86400) return `hace ${plural(Math.round(s / 3600), 'hora')}`;
  return `hace ${plural(Math.round(s / 86400), 'día')}`;
}

/* ---------- Datos de demostración (fechas relativas a hoy) ----------
   Un lote se registra en la web con sus 6 datos (queda "pendiente de entrada") y suma stock
   cuando el operario escanea su etiqueta y confirma la entrada en la app móvil. */
function semilla() {
  const L = (codigo, nombre, lote, ingreso, vence, proveedor, p, e, n, cant) => {
    const t = aFecha(masDias(ingreso)).getTime() + 9.5 * HORA;
    return { id: nuevoId(), codigo, nombre, lote, ingreso: masDias(ingreso), vence: masDias(vence), proveedor, p, e, n, cant, stock: cant, registrado: t, recibido: t };
  };
  const lotes = [
    L('7805550001290', 'Guantes de nitrilo talla M', 'L-2025-098', -260, -10, 'Distribuidora Médica Sur', 1, 4, 1, 40),
    L('7805550001290', 'Guantes de nitrilo talla M', 'L-2026-077', -120, 53, 'Distribuidora Médica Sur', 1, 1, 1, 300),
    L('7805550001290', 'Guantes de nitrilo talla M', 'L-2026-102', -75, 280, 'Distribuidora Médica Sur', 1, 2, 1, 500),
    L('7805550001306', 'Guantes de nitrilo talla L', 'L-2026-080', -110, 140, 'Distribuidora Médica Sur', 1, 1, 2, 250),
    L('7801112223334', 'Mascarilla 3 pliegues', 'L-2026-061', -130, 300, 'Protec Salud Ltda.', 1, 1, 3, 1000),
    L('7801112223358', 'Cofia desechable', 'L-2026-044', -150, 440, 'Protec Salud Ltda.', 1, 1, 4, 800),
    L('7804512000318', 'Jeringa 5 ml desechable', 'L-2025-114', -300, -7, 'Insumos Andes Ltda.', 1, 4, 2, 120),
    L('7804512000318', 'Jeringa 5 ml desechable', 'L-2026-120', -40, 380, 'Insumos Andes Ltda.', 1, 3, 2, 600),
    L('7801234500127', 'Suero fisiológico 500 ml', 'L-2026-031', -160, 16, 'Laboratorio Austral', 2, 2, 1, 144),
    L('7801234500127', 'Suero fisiológico 500 ml', 'L-2026-095', -60, 200, 'Laboratorio Austral', 2, 1, 1, 240),
    L('7809876500442', 'Gasa estéril 10x10', 'L-2026-058', -140, 28, 'Textiles Clínicos del Pacífico', 2, 2, 3, 350),
    L('7809876500459', 'Apósito transparente 6x7', 'L-2026-070', -100, 330, 'Textiles Clínicos del Pacífico', 2, 3, 2, 180),
    L('7803330002215', 'Pinza Kelly curva 14 cm', 'L-2026-090', -90, 560, 'Instrumental Quirúrgico Norte', 3, 1, 1, 25),
    L('7803330002239', 'Tijera Mayo recta 17 cm', 'L-2026-091', -90, 620, 'Instrumental Quirúrgico Norte', 3, 2, 2, 18),
    L('7803330002246', 'Porta agujas Mayo-Hegar', 'L-2026-093', -85, 600, 'Instrumental Quirúrgico Norte', 3, 3, 1, 12),
  ];
  const movs = lotes.map(l => mov('Entrada', l, l.cant, 'Entrada confirmada por escaneo', l.recibido, 'Operario de Bodega'));
  // Lotes ya registrados por el Jefe de Bodega, esperando que el operario escanee su etiqueta.
  const pend = (codigo, nombre, lote, vence, proveedor, p, e, n, cant) =>
    ({ id: nuevoId(), codigo, nombre, lote, ingreso: hoy(), vence: masDias(vence), proveedor, p, e, n, cant, stock: 0, registrado: Date.now() - 3 * HORA, recibido: null });
  lotes.push(pend('7801234500219', 'Suero glucosado 5%', 'L-2026-035', 134, 'Laboratorio Austral', 2, 2, 2, 200));
  lotes.push(pend('7801112223372', 'Alcohol gel 500 ml', 'L-2026-162', 400, 'Protec Salud Ltda.', 2, 3, 1, 120));
  const suero = lotes[8];
  suero.stock -= 48;
  movs.push(mov('Salida', suero, 48, 'Pedido para clínica', Date.now() - 50 * 60000, 'Operario de Bodega'));
  movs.push(mov('Rechazada', lotes[6], 30, 'Intento de salida de lote vencido', Date.now() - 20 * 60000, 'Operario de Bodega'));
  return { lotes, movs };
}

/* ---------- Persistencia ---------- */
function datosValidos(d) {
  const fecha = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
  return !!d && Array.isArray(d.lotes) && Array.isArray(d.movs)
    && d.lotes.every(l => l && /^\d{8,14}$/.test(l.codigo) && l.nombre && l.lote && fecha(l.ingreso) && fecha(l.vence) && l.proveedor
      && [1, 2, 3].includes(l.p) && l.e >= 1 && l.e <= 4 && l.n >= 1 && l.n <= 4 && Number.isInteger(l.stock) && l.stock >= 0 && Number.isInteger(l.cant))
    && d.movs.every(m => m && typeof m.t === 'number' && ['Entrada', 'Salida', 'Rechazada'].includes(m.tipo));
}
function leerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
let db = datosValidos(leerJSON(K_DATOS)) ? leerJSON(K_DATOS) : semilla();
let respaldos = Array.isArray(leerJSON(K_RESP)) ? leerJSON(K_RESP) : [];

function guardar() {
  try { localStorage.setItem(K_DATOS, JSON.stringify(db)); }
  catch { toast('No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.'); }
}
function respaldar(tipo) {
  respaldos.unshift({ t: Date.now(), tipo, datos: JSON.stringify(db) });
  respaldos = respaldos.slice(0, MAX_RESPALDOS);
  try { localStorage.setItem(K_RESP, JSON.stringify(respaldos)); } catch { toast('No se pudo guardar el respaldo.'); }
}
const ultimoResp = () => respaldos[0]?.t ?? 0;
function revisarRespaldo() { if (Date.now() - ultimoResp() >= HORA) respaldar('Automático'); }

/* ---------- Reglas de negocio ---------- */
const enMovil = () => typeof location !== 'undefined' && /^#\/m(\/|$|\?)/.test(location.hash);
const usuario = () => typeof location === 'undefined' ? 'Sistema' : enMovil() ? 'Operario de Bodega' : 'Jefe de Bodega';
function mov(tipo, l, cant, detalle, t = Date.now(), quien = usuario()) {
  return { t, tipo, codigo: l.codigo, nombre: l.nombre, lote: l.lote, vence: l.vence, ubic: ubic(l), cant, detalle, usuario: quien };
}
const registrarMov = (...a) => db.movs.push(mov(...a));   // RF6: toda entrada y salida queda registrada

function estado(l) {
  const d = diasHasta(l.vence);
  if (d <= 0) return { k: 'bloq', txt: 'Bloqueado', d };                       // RF2: vencido = bloqueado
  if (l.recibido && l.stock <= 0) return { k: 'agot', txt: 'Agotado', d };
  if (d <= DIAS_ALERTA) return { k: 'vencer', txt: `Vence en ${plural(d, 'día')}`, d }; // RF4
  return { k: 'apto', txt: 'Apto FIFO', d };
}
const badge = l => { const e = estado(l); return `<span class="badge b-${e.k}">${e.txt}</span>`; };
const conStock = () => db.lotes.filter(l => l.recibido && l.stock > 0);
const alertas = () => conStock().filter(l => ['bloq', 'vencer'].includes(estado(l).k)).sort((a, b) => a.vence.localeCompare(b.vence));
function productosConStock() {
  const m = new Map();
  conStock().forEach(l => m.set(l.codigo, l.nombre));
  return [...m].map(([codigo, nombre]) => ({ codigo, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// RF1: sale primero lo que ingresó primero; los lotes vencidos nunca entran al plan.
function colaFIFO(codigo) {
  return conStock().filter(l => l.codigo === codigo)
    .sort((a, b) => a.ingreso.localeCompare(b.ingreso) || a.recibido - b.recibido || a.vence.localeCompare(b.vence));
}
function planSalida(codigo, cant) {
  const cola = colaFIFO(codigo);
  const aptos = cola.filter(l => estado(l).k !== 'bloq');
  const pasos = [];
  let resto = cant;
  for (const l of aptos) {
    if (resto <= 0) break;
    const q = Math.min(resto, l.stock);
    pasos.push({ l, q });
    resto -= q;
  }
  return { cola, aptos, pasos, disponible: aptos.reduce((s, l) => s + l.stock, 0), falta: Math.max(resto, 0) };
}
const rutaTexto = pts => 'Ruta de picking sugerida: Andén → ' + pts.map(([p, e, n]) => `Pasillo ${p} → E${e} (Nivel ${n})`).join(' → ');
const rutaParam = pasos => pasos.map(({ l }) => `${l.p}.${l.e}.${l.n}`).join(',');

function ejecutarSalida(codigo, cant, detalle = 'Pedido para clínica') {
  if (!Number.isInteger(cant) || cant < 1) return 'Ingrese una cantidad entera mayor a 0.';
  const plan = planSalida(codigo, cant);
  if (!plan.cola.length) return 'El producto no tiene stock en bodega.';
  if (!plan.aptos.length) {
    registrarMov('Rechazada', plan.cola[0], cant, 'Solo hay lotes vencidos: salida bloqueada');
    guardar();
    return 'Salida bloqueada: todos los lotes de este producto están vencidos.';
  }
  if (plan.falta > 0) return `Stock apto insuficiente: solo hay ${n0(plan.disponible)} unidades disponibles.`;
  plan.pasos.forEach(({ l, q }) => { l.stock -= q; registrarMov('Salida', l, q, detalle); });
  guardar();
  return null;
}

// RF3 + integridad: los 6 datos son obligatorios y no se aceptan código+lote duplicados.
function validar(x) {
  const err = {};
  if (!/^\d{8,14}$/.test(x.codigo)) err.codigo = x.codigo ? 'Debe tener entre 8 y 14 dígitos (EAN/GTIN)' : 'Obligatorio';
  if (x.nombre.length < 3) err.nombre = x.nombre ? 'Mínimo 3 caracteres' : 'Obligatorio';
  else {
    const otro = db.lotes.find(l => l.codigo === x.codigo);
    if (otro && otro.nombre.toLowerCase() !== x.nombre.toLowerCase()) err.nombre = `Este código corresponde a "${otro.nombre}"`;
  }
  if (!x.lote) err.lote = 'Obligatorio';
  else if (!/^[A-Z0-9-]{3,20}$/.test(x.lote)) err.lote = 'Solo letras, números y guiones (3 a 20)';
  if (!x.vence) err.vence = 'Obligatorio';
  else if (diasHasta(x.vence) <= 0) err.vence = 'Lote vencido: no se puede ingresar';
  if (!x.proveedor) err.proveedor = 'Obligatorio';
  if (!(x.p >= 1 && x.p <= 3 && x.e >= 1 && x.e <= 4 && x.n >= 1 && x.n <= 4)) err.ubic = 'Seleccione pasillo, estante y nivel';
  if (!/^\d+$/.test(x.cant) || +x.cant < 1) err.cant = 'Ingrese una cantidad entera mayor a 0';
  const dup = db.lotes.find(l => l.codigo === x.codigo && l.lote === x.lote);
  if (dup) { err.codigo = 'Código y lote duplicados'; err.lote = `Este lote ya existe en ${ubic(dup)}`; err.dup = dup; }
  return err;
}
function registrarLote(x) {
  const l = { id: nuevoId(), codigo: x.codigo, nombre: x.nombre, lote: x.lote, ingreso: hoy(), vence: x.vence, proveedor: x.proveedor,
    p: x.p, e: x.e, n: x.n, cant: +x.cant, stock: 0, registrado: Date.now(), recibido: null };
  db.lotes.push(l);
  guardar();
  return l;
}
// El escaneo confirma la entrada física del lote y recién ahí suma al stock (una sola vez).
function confirmarEntrada(l) {
  if (l.recibido) return 'duplicado';
  if (estado(l).k === 'bloq') {
    registrarMov('Rechazada', l, l.cant, 'Entrada de lote vencido rechazada');
    guardar();
    return 'vencido';
  }
  l.recibido = Date.now();
  l.ingreso = hoy();
  l.stock = l.cant;
  registrarMov('Entrada', l, l.cant, 'Entrada confirmada por escaneo');
  guardar();
  return null;
}
// Un QR de etiqueta trae "código|lote"; un código de barras trae solo el código.
function parsearEscaneo(txt) {
  const [codigo = '', lote = ''] = String(txt).trim().split('|').map(s => s.trim());
  return { codigo: codigo.replace(/\s/g, ''), lote: lote.toUpperCase() };
}

/* ---------- Interfaz: utilidades ---------- */
let tToast;
function toast(msg) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  el.classList.remove('oculto');
  clearTimeout(tToast);
  tToast = setTimeout(() => el.classList.add('oculto'), 3800);
}
function beep() {   // alerta sonora + vibración en el celular
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.4);
    o.onended = () => ctx.close();
  } catch { /* sin audio */ }
  navigator.vibrate?.(300);
}
const aviso = (tipo, html) => `<div class="aviso ${tipo}" role="alert">${html}</div>`;

// Cámara del celular (RNF1). Si el navegador no tiene BarcodeDetector se usa el lector o el teclado.
const camaraDisponible = typeof window !== 'undefined' && 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
async function escanearCamara(cont, alLeer) {
  let stream;
  const previo = cont.innerHTML;
  try {
    const det = new window.BarcodeDetector();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    cont.innerHTML = '<video class="video-cam" playsinline muted></video>';
    const v = $('video', cont);
    v.srcObject = stream;
    await v.play();
    const parar = () => { stream.getTracks().forEach(t => t.stop()); if (document.body.contains(cont)) cont.innerHTML = previo; };
    const ciclo = async () => {
      if (!document.body.contains(v)) return parar();
      try { const r = await det.detect(v); if (r[0]) { parar(); alLeer(r[0].rawValue); return; } } catch { /* cuadro sin código */ }
      setTimeout(ciclo, 200);
    };
    ciclo();
  } catch (e) {
    stream?.getTracks().forEach(t => t.stop());
    toast('No se pudo usar la cámara: ' + e.message);
  }
}

const ICO = {
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M16 8v8"/></svg>',
  salida: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h13M11 6l6 6-6 6M21 5v14"/></svg>',
  mapa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
  mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
};

/* ---------- Mockup 1: Panel general (web) ---------- */
const kpi = (l, n, d, color) => `<div class="card kpi"><div class="l">${l}</div><div class="n" style="color:${color}">${n}</div><div class="d">${d}</div></div>`;
function colaHTML(codigo) {
  let primero = true;
  return colaFIFO(codigo).map(l => {
    const bloq = estado(l).k === 'bloq';
    const cls = bloq ? 'bloq' : primero ? 'primero' : '';
    const tag = bloq ? '<span class="badge b-bloq">Bloqueado</span>' : primero ? '<span class="badge b-apto">Sale primero</span>' : '<span class="badge b-espera">En espera</span>';
    if (!bloq) primero = false;
    return `<div class="item ${cls}"><div><b>Lote ${esc(l.lote)}</b><small>Ingresó ${fFecha(l.ingreso)} · ${ubic(l)} · ${n0(l.stock)} u.</small></div>${tag}</div>`;
  }).join('') || '<div class="vacio">Sin stock</div>';
}
function vPanel(q) {
  const cs = conStock(), al = alertas();
  const porV = al.filter(l => estado(l).k === 'vencer').length, bl = al.length - porV;
  const completos = db.lotes.filter(l => l.codigo && l.nombre && l.lote && l.vence && l.proveedor && l.p && l.e && l.n).length;
  const sal = db.movs.filter(m => m.tipo === 'Salida');
  const salVenc = sal.filter(m => m.vence <= iso(new Date(m.t))).length;
  const todas = q.get('todas') === '1';
  const lista = todas ? al : al.slice(0, 5);
  const prod = q.get('fifo') || (al.find(l => estado(l).k === 'vencer') || cs[0])?.codigo;
  const nombreProd = cs.find(l => l.codigo === prod)?.nombre ?? '';
  const movs = [...db.movs].sort((a, b) => b.t - a.t).slice(0, 5);
  return {
    tit: 'Panel general', sub: fechaLarga(),
    html: `<div class="kpis">
      ${kpi('Insumos registrados', n0(db.lotes.length), `${db.lotes.length ? Math.round(completos / db.lotes.length * 100) : 100}% con los 6 datos obligatorios`, 'inherit')}
      ${kpi('Lotes próximos a vencer', porV, `Vencen en los próximos ${DIAS_ALERTA} días`, 'var(--ambar)')}
      ${kpi('Lotes bloqueados', bl, 'Vencidos · no se pueden despachar', 'var(--rojo)')}
      ${kpi('Despachos de vencidos', (sal.length ? Math.round(salVenc / sal.length * 100) : 0) + '%', 'Meta del proyecto cumplida', 'var(--verde)')}
    </div>
    <div class="grid-2">
      <div class="card"><div class="card-tit"><h2>Alertas de vencimiento</h2>${al.length > 5 ? `<a href="#/panel?todas=${todas ? 0 : 1}${prod ? '&fifo=' + prod : ''}">${todas ? 'Ver menos' : 'Ver todas'}</a>` : ''}</div>
        ${lista.length ? `<div class="tabla-scroll"><table><thead><tr><th>Código</th><th>Insumo</th><th>Lote</th><th>Vence</th><th>Ubicación</th><th>Estado</th></tr></thead><tbody>
        ${lista.map(l => `<tr class="clic ${l.codigo === prod ? 'sel' : ''}" data-fifo="${l.codigo}" title="Ver su salida FIFO"><td>${l.codigo}</td><td class="w">${esc(l.nombre)}</td><td>${esc(l.lote)}</td><td>${fFecha(l.vence)}</td><td>${ubic(l)}</td><td>${badge(l)}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="vacio">No hay lotes vencidos ni próximos a vencer.</div>'}</div>
      <div>
        <div class="card"><h2 style="margin-bottom:2px">Próxima salida FIFO</h2><div class="sub" style="margin:0 0 12px">${esc(nombreProd)}</div><div class="cola">${prod ? colaHTML(prod) : ''}</div></div>
        <div class="card"><h2>Últimos movimientos</h2>${movs.length ? `<ul class="movs">${movs.map(m => `<li><span><span class="t-${m.tipo}">${m.tipo}</span> · ${esc(m.nombre)} ×${n0(m.cant)}${m.tipo === 'Rechazada' ? ' (vencido)' : ''}</span><small>${fCuando(m.t)}</small></li>`).join('')}</ul>` : '<div class="vacio">Sin movimientos</div>'}</div>
      </div>
    </div>`,
    init() { $$('[data-fifo]').forEach(tr => { tr.onclick = () => ir(`#/panel?fifo=${tr.dataset.fifo}${todas ? '&todas=1' : ''}`); }); },
  };
}

/* ---------- Mockup 2: Mapa 2D de bodega (web y app) ---------- */
function vMapa(q, movil = false) {
  const base = movil ? '#/m/mapa' : '#/mapa';
  const r = q.get('r') || '';
  const marcas = r.split(',').filter(Boolean).map(s => s.split('.').map(Number)).filter(m => PASILLOS[m[0]] && m[1] >= 1 && m[1] <= 4);
  let sp = +q.get('p') || marcas[0]?.[0] || 1, se = +q.get('e') || marcas[0]?.[1] || 1;
  if (!PASILLOS[sp]) sp = 1;
  if (!(se >= 1 && se <= 4)) se = 1;
  const lotesEn = (p, e) => conStock().filter(l => l.p === p && l.e === e);
  const peor = ls => ls.some(l => estado(l).k === 'bloq') ? 'bloq' : ls.some(l => estado(l).k === 'vencer') ? 'vencer' : ls.length ? 'apto' : 'vacio-e';
  const plano = [1, 2, 3].map(p => `<div class="pasillo-tit pas-${p}">Pasillo ${p} · ${PASILLOS[p]}</div><div class="estantes">${[1, 2, 3, 4].map(e => {
    const idx = marcas.findIndex(m => m[0] === p && m[1] === e);
    return `<button class="estante ${peor(lotesEn(p, e))} ${p === sp && e === se ? 'sel' : ''}" data-p="${p}" data-e="${e}" aria-label="Pasillo ${p} estante ${e}">${idx >= 0 ? `<span class="pin">${idx + 1}</span>` : ''}<b>E${e}</b><small>Niveles 1–4</small></button>`;
  }).join('')}</div>`).join('');
  const ls = lotesEn(sp, se);
  const salidaDe = ls.find(l => estado(l).k !== 'bloq');
  const ruta = marcas.length ? marcas.map(m => [m[0], m[1], m[2] || 1]) : salidaDe ? [[sp, se, salidaDe.n]] : [];
  const niveles = [1, 2, 3, 4].map(n => {
    const ln = ls.filter(l => l.n === n);
    return `<div class="nivel"><span class="nv">N${n}</span><div class="info">${ln.length ? ln.map(l => `<div><b>${esc(l.nombre)}</b><small>${esc(l.lote)} · vence ${fFecha(l.vence)} · ${n0(l.stock)} u.</small></div><div>${badge(l)}</div>`).join('') : '<small>Vacío</small>'}</div></div>`;
  }).join('');
  return {
    tit: movil ? 'Mapa de bodega' : 'Mapa 2D de bodega', sub: 'Vista en planta · haz clic en un estante para ver sus niveles',
    html: `<div class="leyenda" style="margin-bottom:14px"><span><i style="border-color:#22a355;background:var(--verde-claro)"></i>Disponible (apto FIFO)</span><span><i style="border-color:#e08a1e;background:var(--ambar-claro)"></i>Próximo a vencer</span><span><i style="border-color:#dc2626;background:var(--rojo-claro)"></i>Lote bloqueado</span></div>
    <div class="grid-2">
      <div class="card"><div class="plano-tit">Plano bodega El Punto<span class="anden">Entrada / Andén de despacho ↓</span></div>${plano}
        ${ruta.length ? `<div class="ruta">→ ${rutaTexto(ruta)}</div>` : ''}</div>
      <div class="card"><div class="sub" style="text-transform:uppercase;font-weight:600;margin:0">Estante seleccionado</div><h2 style="font-size:24px;margin:4px 0 0">Estante E${se}</h2><div class="sub" style="margin-bottom:14px">Pasillo ${sp} · ${PASILLOS[sp]}</div>
        ${niveles}
        ${salidaDe ? `<a class="btn prim" style="width:100%" href="#/m/salida?codigo=${salidaDe.codigo}">Generar salida FIFO desde este estante</a>` : ''}
      </div>
    </div>`,
    init() { $$('.estante').forEach(b => { b.onclick = () => ir(`${base}?p=${b.dataset.p}&e=${b.dataset.e}${r ? '&r=' + r : ''}`); }); },
  };
}

/* ---------- Mockup 3: Registro de insumo (web) ---------- */
function vRegistro(q) {
  const sel = (nombre, max, pref, etiqueta) => `<select name="${nombre}" aria-label="${etiqueta}"><option value="">${etiqueta}</option>${Array.from({ length: max }, (_, i) => `<option value="${i + 1}">${pref}${i + 1}</option>`).join('')}</select>`;
  const proveedores = [...new Set(db.lotes.map(l => l.proveedor))];
  return {
    tit: 'Registrar nuevo insumo', sub: 'Los 6 datos son obligatorios. No se puede guardar un insumo incompleto.',
    html: `<div class="grid-2"><div class="card"><form id="f-reg" novalidate autocomplete="off">
      <div id="reg-aviso"></div>
      <div class="fila">
        <div class="campo" data-c="codigo"><label for="codigo">Código (EAN-13 / QR) <span class="req">*</span></label>
          <input id="codigo" name="codigo" inputmode="numeric" maxlength="60" value="${esc(q.get('codigo'))}" placeholder="Escanee o digite el código"><div class="msg">Lector de código de barras / QR: escanee aquí</div></div>
        <div class="campo" data-c="nombre"><label for="nombre">Nombre del insumo <span class="req">*</span></label>
          <input id="nombre" name="nombre" maxlength="80"><div class="msg"></div></div>
        <div class="campo" data-c="lote"><label for="lote">N° de lote <span class="req">*</span></label>
          <input id="lote" name="lote" maxlength="20" placeholder="Ej: L-2026-150"><div class="msg">Trazabilidad del lote de origen</div></div>
        <div class="campo" data-c="vence"><label for="vence">Fecha de vencimiento <span class="req">*</span></label>
          <input id="vence" name="vence" type="date" min="${masDias(1)}"><div class="msg"></div></div>
        <div class="campo" data-c="proveedor"><label for="proveedor">Proveedor <span class="req">*</span></label>
          <input id="proveedor" name="proveedor" maxlength="80" list="dl-prov"><datalist id="dl-prov">${proveedores.map(p => `<option value="${esc(p)}">`).join('')}</datalist><div class="msg"></div></div>
        <div class="campo" data-c="ubic"><label>Ubicación física <span class="req">*</span></label>
          <div class="fila3">${sel('p', 3, 'Pasillo ', 'Pasillo')}${sel('e', 4, 'E', 'Estante')}${sel('n', 4, 'Nivel ', 'Nivel')}</div><div class="msg"></div></div>
        <div class="campo" data-c="cant"><label for="cant">Cantidad de entrada <span class="req">*</span></label>
          <input id="cant" name="cant" type="number" min="1" step="1" inputmode="numeric" placeholder="Unidades"><div class="msg"></div></div>
      </div>
      <div class="pie-form"><button type="button" class="btn" id="cancelar">Cancelar</button><button class="btn prim">Guardar insumo</button></div>
    </form></div>
    <div><div class="card"><h2>Datos obligatorios</h2><div class="checklist" id="chk"></div></div>
      <div class="card"><h2>Ubicación en el mapa</h2><div class="estantes mini" id="ub-est"></div><div id="ub-prev" class="sub" style="margin:10px 0"></div><a href="#/mapa">Abrir mapa de bodega</a></div></div></div>`,
    init: initRegistro,
  };
}
function leerRegistro(f) {
  const v = n => (f.elements[n]?.value ?? '').trim();
  return { codigo: v('codigo'), nombre: v('nombre'), lote: v('lote').toUpperCase(), vence: v('vence'), proveedor: v('proveedor'), p: +v('p'), e: +v('e'), n: +v('n'), cant: v('cant') };
}
function initRegistro() {
  const f = $('#f-reg');
  const tocados = new Set();
  const revisar = (todo) => {
    const x = leerRegistro(f), err = validar(x);
    $$('.campo', f).forEach(c => {
      const k = c.dataset.c, msg = $('.msg', c);
      if (!c.dataset.def) c.dataset.def = msg.textContent;
      const mostrar = err[k] && (todo || tocados.has(k));
      c.classList.toggle('error', !!mostrar);
      msg.textContent = mostrar ? err[k] : c.dataset.def;
    });
    const filas = [['Código', 'codigo', x.codigo], ['Nombre', 'nombre', x.nombre], ['Lote', 'lote', x.lote], ['Fecha de vencimiento', 'vence', x.vence], ['Proveedor', 'proveedor', x.proveedor], ['Ubicación', 'ubic', x.p && x.e && x.n]];
    $('#chk').innerHTML = filas.map(([t, k, val]) => {
      const [cls, txt] = err.dup && (k === 'codigo' || k === 'lote') ? ['err-t', 'Duplicado'] : !val ? ['pend-t', 'Pendiente'] : err[k] ? ['err-t', 'Revisar'] : ['ok-t', 'Completo'];
      return `<div><span>${t}</span><span class="${cls}">${txt}</span></div>`;
    }).join('');
    $('#ub-est').innerHTML = [1, 2, 3, 4].map(e => `<button type="button" class="${x.e === e ? 'sel' : ''}" data-est="${e}">E${e}</button>`).join('');
    const ocup = x.p && x.e && x.n ? conStock().filter(l => l.p === x.p && l.e === x.e && l.n === x.n) : [];
    $('#ub-prev').innerHTML = x.p && x.e && x.n
      ? `Pasillo ${x.p} (${PASILLOS[x.p]}) · Estante E${x.e} · Nivel ${x.n}<br>${ocup.length ? 'Ya contiene: ' + ocup.map(l => esc(l.nombre)).join(', ') : 'Posición libre'}`
      : 'Seleccione pasillo, estante y nivel.';
    return { x, err };
  };
  const procesarCodigo = () => {
    const { codigo, lote } = parsearEscaneo(f.elements.codigo.value);
    f.elements.codigo.value = codigo;
    if (lote) f.elements.lote.value = lote;
    const conocido = db.lotes.find(l => l.codigo === codigo);
    if (conocido) {
      if (!f.elements.nombre.value) f.elements.nombre.value = conocido.nombre;
      if (!f.elements.proveedor.value) f.elements.proveedor.value = conocido.proveedor;
    }
    tocados.add('codigo');
    if (lote) tocados.add('lote');
    revisar(false);
    return lote;
  };
  // Los lectores de código de barras escriben el código y envían Enter: no debe guardar el formulario.
  f.elements.codigo.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    (procesarCodigo() ? f.elements.vence : f.elements.nombre).focus();
  });
  f.elements.codigo.addEventListener('change', procesarCodigo);
  const tocar = ev => { const c = ev.target.closest('.campo'); if (c) tocados.add(c.dataset.c); revisar(false); };
  f.addEventListener('input', tocar);
  f.addEventListener('change', tocar);
  $('#ub-est').addEventListener('click', ev => {
    const b = ev.target.closest('[data-est]');
    if (!b) return;
    f.elements.e.value = b.dataset.est;
    if (!f.elements.p.value) f.elements.p.value = '1';
    tocados.add('ubic');
    revisar(false);
  });
  $('#cancelar').onclick = () => ir('#/panel');
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const { x, err } = revisar(true);
    if (err.dup) {
      beep();
      $('#reg-aviso').innerHTML = aviso('error', `<b>Este lote ya está registrado.</b> El código ${esc(x.codigo)} con lote ${esc(x.lote)} existe en ${ubic(err.dup)}. Revisa el lote: no se puede registrar dos veces.`);
      return;
    }
    if (Object.keys(err).length) {
      $('#reg-aviso').innerHTML = aviso('error', '<b>No se puede guardar un insumo incompleto o inválido.</b> Revise los campos marcados en rojo.');
      $('.campo.error input, .campo.error select', f)?.focus();
      return;
    }
    const l = registrarLote(x);
    toast(`Insumo registrado: ${l.nombre}`);
    irConAviso('#/registro', aviso('ok', `<b>Insumo registrado con sus 6 datos obligatorios.</b> ${esc(l.nombre)} · lote ${esc(l.lote)} · ${ubic(l)}.<br>
      Queda <b>pendiente de entrada</b>: el operario escanea la etiqueta <b>${l.codigo}|${esc(l.lote)}</b> en la app móvil y se suman ${n0(l.cant)} u. al stock.
      <a href="#/m/escanear?codigo=${l.codigo}%7C${encodeURIComponent(l.lote)}">Abrir escaneo en la app móvil</a>`));
  });
  if (f.elements.codigo.value) procesarCodigo();
  revisar(false);
}

/* ---------- Mockup 4: Inicio (app móvil) ---------- */
function mInicio() {
  const al = alertas(), pv = al.filter(l => estado(l).k === 'vencer').length, bl = al.length - pv;
  return {
    html: `${al.length ? `<div class="aviso warn" style="font-weight:600;margin:0">⚠ ${plural(pv, 'lote')} por vencer · ${plural(bl, 'lote bloqueado', 'lotes bloqueados')}</div>` : ''}
      <a class="btn verde mgrande" href="#/m/escanear">${ICO.scan}Escanear producto</a>
      <a class="btn b-navy mgrande" href="#/m/salida">${ICO.salida}Salida FIFO</a>
      <a class="btn prim mgrande" href="#/m/mapa">${ICO.mapa}Ver mapa de bodega</a>
      <a class="btn mgrande" href="#/m/escanear">${ICO.mas}Registrar entrada</a>`,
  };
}

/* ---------- Mockups 5 y 7: Escaneo y Escaneo duplicado (app móvil) ---------- */
function mEscanear(q) {
  const pendientes = db.lotes.filter(l => !l.recibido);
  return {
    tit: 'Escanear producto',
    html: `<div class="visor"><div class="marco" id="marco"><div class="barras"></div><div class="laser"></div></div>
        <p>Apunta la cámara al código de barras o QR</p>${camaraDisponible ? '<button type="button" class="btn chico" id="cam">📷 Activar cámara</button>' : ''}</div>
      <div class="campo" style="margin:0"><label for="esc">Lector de código / teclado</label><input id="esc" placeholder="Escanee la etiqueta y presione Enter"></div>
      <div id="esc-res" class="pila"></div>
      ${pendientes.length ? `<div class="sub" style="margin:0">Etiquetas pendientes de entrada (toque para simular la lectura):</div>
        <div class="chips">${pendientes.map(l => `<button type="button" class="chip" data-leer="${l.codigo}|${esc(l.lote)}">${esc(l.nombre)} · ${esc(l.lote)}</button>`).join('')}</div>` : ''}`,
    init() {
      const inp = $('#esc');
      const leer = txt => {
        const { codigo, lote } = parsearEscaneo(txt);
        if (!codigo) return;
        const res = $('#esc-res');
        const cands = db.lotes.filter(l => l.codigo === codigo && (!lote || l.lote === lote));
        if (!cands.length) {
          beep();
          res.innerHTML = aviso('error', `<b>Código no registrado.</b> ${esc(codigo)}${lote ? ' · ' + esc(lote) : ''} no existe. El Jefe de Bodega debe registrar el insumo primero.`);
          return;
        }
        const l = lote ? cands[0] : cands.find(x => !x.recibido);
        if (!l) {
          res.innerHTML = aviso('warn', `${esc(cands[0].nombre)} no tiene lotes pendientes de entrada. Escanee el QR del lote (código|lote).`);
          return;
        }
        if (l.recibido) { beep(); return pintarDuplicado(l); }
        const e = estado(l);
        res.innerHTML = `<div class="fcard ${e.k === 'bloq' ? 'bloq' : 'retirar'}"><div class="cab"><small style="margin:0;font-weight:700">Código leído</small>${badge(l)}</div>
            <div class="nombre-leido">${esc(l.nombre)}</div>
            <div class="datos"><div><small>Lote</small><b>${esc(l.lote)}</b></div><div><small>Vence</small><b>${fFecha(l.vence)}</b></div>
            <div><small>Ubicación</small><b>${ubic(l)}</b></div><div><small>Código</small><b>${l.codigo}</b></div><div><small>Cantidad</small><b>${n0(l.cant)} u.</b></div></div></div>
          ${e.k === 'bloq' ? aviso('error', 'Lote vencido: está bloqueado y no puede entrar al stock.') : ''}
          <button class="btn verde" id="confirmar" ${e.k === 'bloq' ? 'disabled' : ''}>Confirmar entrada</button>
          <button class="btn" id="otro">Escanear otro</button>`;
        $('#otro').onclick = () => { res.innerHTML = ''; inp.focus(); };
        $('#confirmar').onclick = () => {
          const r = confirmarEntrada(l);
          if (r === 'duplicado') { beep(); return pintarDuplicado(l); }
          if (r === 'vencido') { beep(); return; }
          toast(`Entrada confirmada: +${n0(l.cant)} u.`);
          res.innerHTML = `${aviso('ok', `<b>Entrada confirmada.</b> ${esc(l.nombre)} · lote ${esc(l.lote)}<br>Se sumaron ${n0(l.cant)} u. al stock en ${ubic(l)}.`)}
            <button class="btn prim" id="otro2">Escanear otro</button>`;
          $('#otro2').onclick = () => render();
        };
      };
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); leer(inp.value); inp.value = ''; } });
      $$('[data-leer]').forEach(b => { b.onclick = () => leer(b.dataset.leer); });
      $('#cam')?.addEventListener('click', () => escanearCamara($('#marco'), leer));
      if (q.get('codigo')) leer(q.get('codigo'));
      else inp.focus();
    },
  };
}
function pintarDuplicado(l) {
  $('.mcont').innerHTML = `<div class="alerta-dup" role="alert"><div class="x">✕</div><h2>Código ya escaneado</h2>
      <p>Este lote ya fue registrado ${hace(l.recibido)}. No se sumó al stock.</p><b>🔊 Alerta sonora activada</b></div>
    <div class="fcard"><div class="cab">${esc(l.nombre)}</div><small>Lote ${esc(l.lote)} · ${ubic(l)}</small></div>
    <div class="empuje"></div>
    <a class="btn prim" href="#/m/escanear" onclick="setTimeout(render)">Entendido, escanear otro</a><a class="btn" href="#/m">Volver al inicio</a>`;
}

/* ---------- Mockup 6: Salida FIFO (app móvil) ---------- */
function mSalida(q) {
  const opciones = '<option value="">Seleccione un producto…</option>' + productosConStock()
    .map(p => `<option value="${p.codigo}" ${p.codigo === q.get('codigo') ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('');
  return {
    tit: 'Salida FIFO',
    html: `<div class="fila-pedido"><select id="s-prod" aria-label="Producto">${opciones}</select><input id="s-cant" type="number" min="1" step="1" inputmode="numeric" value="${esc(q.get('cant') || 120)}" aria-label="Unidades del pedido"></div>
      <div id="plan" class="pila"></div>
      <div id="conf" class="pila"><div id="conf-aviso"></div>
        <input id="s-conf" placeholder="Lote o QR de la etiqueta" aria-label="Lote escaneado">
        <button class="btn verde" id="s-escanear">Escanear lote para confirmar</button>
        <a class="btn" id="s-mapa" href="#/m/mapa">Ver en el mapa</a></div>`,
    init() {
      const sel = $('#s-prod'), cant = $('#s-cant'), inp = $('#s-conf');
      let confirmados = new Set();
      const avisoConf = html => { $('#conf-aviso').innerHTML = html; };
      const pintar = () => {
        const c = sel.value, n = parseInt(cant.value, 10) || 0;
        const pl = c ? planSalida(c, n) : null;
        let valido = false, html = '';
        if (!pl) html = '<div class="vacio">Seleccione el producto del pedido.</div>';
        else {
          html = `<div class="sub" style="margin:0">Pedido para clínica · ${plural(n, 'unidad', 'unidades')}</div><h2 style="margin:0">${esc(pl.cola[0]?.nombre ?? '')}</h2>`;
          if (!pl.aptos.length) html += aviso('error', '<b>Salida bloqueada.</b> Todos los lotes de este producto están vencidos.');
          else if (n < 1) html += aviso('warn', 'Ingrese las unidades del pedido.');
          else if (n > pl.disponible) html += aviso('error', `Stock apto insuficiente: solo hay ${n0(pl.disponible)} unidades.`);
          else valido = true;
          html += [...pl.aptos, ...pl.cola.filter(l => estado(l).k === 'bloq')].map(l => {
            const i = pl.pasos.findIndex(s => s.l === l);
            if (estado(l).k === 'bloq') return `<div class="fcard bloq"><div class="cab">Lote ${esc(l.lote)}<span class="badge b-bloq">Bloqueado</span></div><small>Venció el ${fFecha(l.vence)} · no se puede despachar</small></div>`;
            if (i < 0 || !valido) return `<div class="fcard"><div class="cab">Lote ${esc(l.lote)}<span class="badge b-espera">En espera</span></div><small>Ingresó ${fFecha(l.ingreso)} · vence ${fFecha(l.vence)}</small><small>Se libera cuando se agoten los lotes anteriores</small></div>`;
            const hecho = confirmados.has(l.id);
            return `<div class="fcard ${hecho ? 'hecho' : 'retirar'}"><div class="cab">${i + 1}. Lote ${esc(l.lote)}<span class="badge b-apto">${hecho ? '✓ Retirado' : 'Retirar ' + n0(pl.pasos[i].q)}</span></div><small>Ingresó ${fFecha(l.ingreso)} · vence ${fFecha(l.vence)}</small><div class="ir">Ir a P${l.p} · E${l.e} · Nivel ${l.n}</div></div>`;
          }).join('');
        }
        $('#plan').innerHTML = html;
        $('#conf').classList.toggle('oculto', !valido);
        $('#s-mapa').href = valido ? `#/m/mapa?r=${rutaParam(pl.pasos)}` : '#/m/mapa';
        return { pl, n };
      };
      const reiniciar = () => { confirmados = new Set(); avisoConf(''); pintar(); };
      const confirmar = valor => {
        const { pl, n } = pintar();
        if (!pl || !valor.trim()) return;
        const leido = parsearEscaneo(valor);
        const loteLeido = (leido.lote || leido.codigo).toUpperCase();
        const siguiente = pl.pasos.find(s => !confirmados.has(s.l.id));
        const lote = pl.cola.find(l => l.lote === loteLeido);
        if (siguiente && lote === siguiente.l) {
          confirmados.add(lote.id);
          avisoConf('');
          if (pl.pasos.every(s => confirmados.has(s.l.id))) {
            const det = pl.pasos.map(({ l, q }) => `${esc(l.lote)} ×${n0(q)}`).join(', ');
            const error = ejecutarSalida(sel.value, n);
            if (error) return avisoConf(aviso('error', error));
            toast('Salida FIFO registrada');
            $('.mcont').innerHTML = `${aviso('ok', `<b>Salida registrada.</b> ${esc(pl.pasos[0].l.nombre)} ×${n0(n)}<br>Lotes: ${det}<br>El stock se actualizó automáticamente.`)}
              <a class="btn prim" href="#/m/salida" onclick="setTimeout(render)">Nueva salida</a><a class="btn" href="#/m">Volver al inicio</a>`;
            return;
          }
          pintar();
          return;
        }
        beep();
        if (lote && estado(lote).k === 'bloq') {
          registrarMov('Rechazada', lote, n, 'Escaneo de lote vencido en salida');
          guardar();
          avisoConf(aviso('error', `<b>Lote ${esc(lote.lote)} vencido.</b> Está bloqueado y no se puede despachar.`));
        } else if (lote) avisoConf(aviso('error', `<b>No corresponde (FIFO).</b> Debe retirar primero el lote ${esc(siguiente.l.lote)} en ${ubic(siguiente.l)}.`));
        else avisoConf(aviso('error', `El lote ${esc(loteLeido)} no pertenece a este producto.`));
      };
      sel.onchange = reiniciar;
      cant.oninput = reiniciar;
      inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); confirmar(inp.value); inp.value = ''; } });
      // Con texto escrito confirma ese lote; si no, abre la cámara (o pide usar el lector).
      $('#s-escanear').onclick = () => {
        if (inp.value.trim()) { confirmar(inp.value); inp.value = ''; }
        else if (camaraDisponible) escanearCamara($('#conf-aviso'), confirmar);
        else { inp.focus(); avisoConf(aviso('info', 'Escanee el lote con el lector o escriba el código del lote y presione Enter.')); }
      };
      pintar();
    },
  };
}
function mMapa(q) { const v = vMapa(q, true); return { tit: 'Mapa de bodega', html: v.html, init: v.init }; }

/* ---------- Navegación ---------- */
const VISTAS_WEB = { panel: vPanel, mapa: vMapa, registro: vRegistro };
const VISTAS_MOVIL = { m: mInicio, 'm/escanear': mEscanear, 'm/salida': mSalida, 'm/mapa': mMapa };
const NAV = [['panel', 'Panel general'], ['mapa', 'Mapa de bodega'], ['registro', 'Registro de insumos']];

function ruta() {
  const [p, qs] = location.hash.replace(/^#\/?/, '').split('?');
  return { p: p || '', q: new URLSearchParams(qs || '') };
}
function ir(h) { if (location.hash === h) render(); else location.hash = h; }
let flash = null;   // aviso que se muestra después de navegar
function irConAviso(h, html) { flash = html; ir(h); }
function pintarRespaldo() {
  const u = ultimoResp();
  $$('.txt-resp').forEach(el => { el.textContent = `Último: ${fCuando(u)} · próximo ${fHora(u + HORA)}`; });
  $$('.txt-resp-m').forEach(el => { el.textContent = fCuando(u); });
}
function render() {
  const { p, q } = ruta();
  window.scrollTo(0, 0);
  if (VISTAS_MOVIL[p]) {
    const v = VISTAS_MOVIL[p](q);
    $('#app').innerHTML = `<div class="movil">
      <header class="mbar">${p === 'm' ? '<div><small>MedStock · Bodega El Punto</small><h1>Hola, operario</h1></div>' : `<a class="atras" href="#/m" aria-label="Volver al inicio">‹</a><h1>${v.tit}</h1>`}</header>
      <div class="mcont">${v.html}</div>
      <div class="mpie">Último respaldo: <span class="txt-resp-m"></span><br><a href="#/panel">🖥 Ir a la plataforma web (Jefe de Bodega)</a></div></div>`;
    pintarRespaldo();
    return v.init?.();
  }
  if (!VISTAS_WEB[p]) return ir('#/panel');
  const v = VISTAS_WEB[p](q);
  $('#app').innerHTML = `<div class="app">
    <aside class="sidebar">
      <div class="logo"><span class="cruz">+</span><div><b>MedStock</b><small>Bodega El Punto</small></div></div>
      <nav class="nav">${NAV.map(([k, t]) => `<a href="#/${k}" class="${k === p ? 'activo' : ''}">${t}</a>`).join('')}</nav>
      <div class="pie"><b>Respaldo automático</b><span class="txt-resp"></span></div>
      <a class="salir" href="#/m">📱 Ir a la app móvil (operario)</a>
      <button class="salir" id="demo">↺ Reiniciar datos de demostración</button>
    </aside>
    <main class="main">
      <header class="top">
        <div><h1>${v.tit}</h1><div class="sub">${v.sub}</div></div>
        <div class="acciones">
          <input class="buscar" id="buscar" type="search" placeholder="Buscar por código, lote o nombre" aria-label="Buscar">
          <a class="btn prim" href="#/registro">+ Registrar entrada</a>
          <div class="usuario"><span class="ini">JB</span><div><b>Jefe de Bodega</b><br>El Punto</div></div>
        </div>
      </header>
      <section id="vista">${v.html}</section>
    </main></div>`;
  // La búsqueda ubica el producto en el mapa (RF5).
  $('#buscar').addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    const t = ev.target.value.trim().toLowerCase();
    const hall = t && conStock().filter(l => `${l.codigo} ${l.lote} ${l.nombre}`.toLowerCase().includes(t));
    if (!hall?.length) return toast('No se encontraron lotes en bodega para esa búsqueda.');
    toast(`${plural(hall.length, 'lote encontrado', 'lotes encontrados')}: ${hall[0].nombre}`);
    ir(`#/mapa?r=${hall.map(l => `${l.p}.${l.e}.${l.n}`).join(',')}`);
  });
  $('#demo').onclick = () => {
    if (!confirm('¿Volver a los datos de demostración? Se hará un respaldo del estado actual antes.')) return;
    respaldar('Antes de reiniciar');
    db = semilla();
    guardar();
    toast('Datos de demostración restablecidos');
    render();
  };
  pintarRespaldo();
  v.init?.();
  if (flash && $('#reg-aviso')) $('#reg-aviso').innerHTML = flash;
  flash = null;
}

function iniciar() {
  if (!localStorage.getItem(K_DATOS)) guardar();
  revisarRespaldo();
  setInterval(() => { revisarRespaldo(); pintarRespaldo(); }, 60000);
  window.addEventListener('hashchange', render);
  render();
}
if (typeof document !== 'undefined' && document.getElementById('app')) iniciar();
