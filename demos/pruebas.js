// Las mismas pruebas corren en la página y en la terminal: node demos/pruebas.js
import { sugerirCategoria, saldar } from './gastos.js';
import { digitoClabe, errorClabe, aCanonico, aSpei, crearProcesador } from './pagos.js';

const igual = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`esperaba ${JSON.stringify(b)} y salió ${JSON.stringify(a)}`); };
const cuenta = (b) => { const d = b + '18000123456789'; return d + digitoClabe(d); };
const pago = { de: 'Ana', para: 'Luis', monto: 100000, moneda: 'COP', clabe: cuenta('012'), motivo: 'CASH' };

export const pruebas = [
  ['Reparte un gasto entre tres personas', () => igual(saldar(['A', 'B', 'C'], [{ quien: 'A', valor: 90 }]).transferencias, [{ de: 'B', a: 'A', valor: 30 }, { de: 'C', a: 'A', valor: 30 }])],
  ['No pide transferencias si todos pagaron igual', () => igual(saldar(['A', 'B'], [{ quien: 'A', valor: 50 }, { quien: 'B', valor: 50 }]).transferencias, [])],
  ['Un grupo sin gastos queda en cero', () => igual(saldar(['A', 'B'], []), { total: 0, parte: 0, transferencias: [] })],
  ['Reconoce palabras con tilde', () => igual(sugerirCategoria('Café y pandebono'), 'Alimentación')],
  ['"Paraguas" no cuenta como recibo del agua', () => igual(sugerirCategoria('paraguas'), null)],
  ['Acepta una CLABE publicada como ejemplo válido', () => igual(errorClabe('002010077777777771'), null)],
  ['Rechaza una CLABE con un dígito cambiado', () => igual(errorClabe('002010077777777772'), 'El dígito de control no coincide. Hay un número mal escrito.')],
  ['Rechaza una CLABE corta', () => igual(errorClabe('0020'), 'La cuenta CLABE debe tener 18 dígitos y esta tiene 4.')],
  ['Convierte el monto a pesos mexicanos', () => igual(aSpei(aCanonico({ ...pago, id: 'PMT-00000001', fecha: '2026-12-23T00:00:00Z' })).monto, 450)],
  ['Una nómina usa el tipo de pago 5', () => igual(aSpei(aCanonico({ ...pago, motivo: 'SALA', id: 'PMT-00000001', fecha: '2026-12-23T00:00:00Z' })).tipoPago, 5)],
  ['Un pago repetido no se cobra dos veces', () => { const p = crearProcesador(); const a = p(pago), b = p(pago); igual([a.repetido, b.repetido, a.spei.claveRastreo === b.spei.claveRastreo], [false, true, true]); }],
  ['Un pago rechazado se puede corregir y reenviar', () => { const p = crearProcesador(); try { p({ ...pago, clabe: '1' }); throw 0; } catch (e) { if (e === 0) throw new Error('debió fallar'); } igual(p(pago).canonico.payment_id, 'PMT-00000001'); }],
];

export const ejecutar = () => pruebas.map(([nombre, f]) => { try { f(); return { nombre, ok: true }; } catch (e) { return { nombre, ok: false, error: e.message }; } });

if (typeof window === 'undefined') {
  const r = ejecutar();
  for (const x of r) console.log(x.ok ? 'ok   ' : 'FALLA', x.nombre, x.error ?? '');
  if (r.some((x) => !x.ok)) process.exitCode = 1;
}
