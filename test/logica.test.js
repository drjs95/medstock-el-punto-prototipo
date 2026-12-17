// Prueba de las reglas de negocio del prototipo. Ejecutar: node test/logica.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const almacen = {};
const ctx = vm.createContext({
  window: {}, navigator: {}, console,
  localStorage: { getItem: k => almacen[k] ?? null, setItem: (k, v) => { almacen[k] = String(v); }, removeItem: k => { delete almacen[k]; } },
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), ctx);
// JSON evita comparar objetos de otro contexto (otro Array.prototype).
const run = code => { const r = vm.runInContext(code, ctx); return r !== null && typeof r === 'object' ? JSON.parse(JSON.stringify(r)) : r; };

// RF1 + RF2: FIFO por fecha de ingreso, saltando el lote vencido L-2025-098.
const plan = run(`planSalida('7805550001290', 350)`);
assert.deepStrictEqual(plan.pasos.map(s => [s.l.lote, s.q]), [['L-2026-077', 300], ['L-2026-102', 50]]);
assert.strictEqual(plan.cola[0].lote, 'L-2025-098');
assert.strictEqual(run(`estado(planSalida('7805550001290', 1).cola[0]).k`), 'bloq');

// RF6: la salida descuenta stock y deja movimientos.
assert.strictEqual(run(`ejecutarSalida('7805550001290', 350)`), null);
assert.strictEqual(run(`db.lotes.find(l => l.lote === 'L-2026-077').stock`), 0);
assert.strictEqual(run(`db.lotes.find(l => l.lote === 'L-2026-102').stock`), 450);
assert.strictEqual(run(`db.lotes.find(l => l.lote === 'L-2025-098').stock`), 40);
assert.match(run(`ejecutarSalida('7805550001290', 9999)`), /insuficiente/);

// RF2: producto con solo lotes vencidos -> salida rechazada y registrada.
run(`db.lotes.filter(l => l.codigo === '7804512000318').forEach(l => { l.vence = masDias(-1); })`);
assert.match(run(`ejecutarSalida('7804512000318', 1)`), /bloqueada/);
assert.strictEqual(run(`db.movs.at(-1).tipo`), 'Rechazada');

// RF3 + integridad: datos obligatorios, duplicados y lotes vencidos.
const base = `{ codigo: '7800000000017', nombre: 'Venda elástica 10 cm', lote: 'L-2026-200', vence: masDias(90), proveedor: 'Proveedor X', p: 2, e: 4, n: 1, cant: '50' }`;
assert.deepStrictEqual(Object.keys(run(`validar(${base})`)), []);
assert.ok(run(`validar({ ...${base}, proveedor: '' })`).proveedor);
assert.ok(run(`validar({ ...${base}, vence: masDias(-3) })`).vence);
assert.ok(run(`validar({ ...${base}, codigo: '7805550001290', nombre: 'Guantes de nitrilo talla M', lote: 'L-2026-102' })`).dup);
assert.ok(run(`validar({ ...${base}, codigo: '7805550001290' })`).nombre, 'mismo código con otro nombre');

// Registro web -> pendiente; el escaneo confirma la entrada una sola vez (mockups 3, 5 y 7).
run(`var nuevo = registrarLote(${base})`);
assert.strictEqual(run(`nuevo.stock`), 0);
assert.strictEqual(run(`conStock().includes(nuevo)`), false);
assert.strictEqual(run(`confirmarEntrada(nuevo)`), null);
assert.strictEqual(run(`nuevo.stock`), 50);
assert.strictEqual(run(`confirmarEntrada(nuevo)`), 'duplicado');
assert.strictEqual(run(`nuevo.stock`), 50, 'el segundo escaneo no suma stock');

// RF4: alertas a 60 días o menos.
assert.strictEqual(run(`estado({ stock: 1, vence: masDias(60) }).k`), 'vencer');
assert.strictEqual(run(`estado({ stock: 1, vence: masDias(61) }).k`), 'apto');

// RNF1: QR "código|lote".
assert.deepStrictEqual(run(`parsearEscaneo(' 7805550001290 | l-2026-077 ')`), { codigo: '7805550001290', lote: 'L-2026-077' });

console.log('OK: todas las reglas de negocio pasan');
