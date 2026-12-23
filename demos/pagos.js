// Versión reducida del adaptador de SPEI de MIPIT: validar, convertir y traducir.
const PESOS = [3, 7, 1];
const BANCOS = { '002': ['Banamex', '40002'], '012': ['BBVA', '40012'], '014': ['Santander', '40014'], '021': ['HSBC', '40021'], '072': ['Banorte', '40072'], '127': ['Azteca', '40127'] };
const TIPO_PAGO = { CASH: 1, SALA: 5, SUPP: 7 };
export const TASAS = { COP: 0.0045, BRL: 3.3 }; // pesos mexicanos por unidad; fijas, de ejemplo
const ORIGEN = { COP: ['BRE_B', 'CO'], BRL: ['PIX', 'BR'] };

export const digitoClabe = (d17) => (10 - ([...d17].reduce((s, d, i) => s + d * PESOS[i % 3], 0) % 10)) % 10;

export function errorClabe(clabe) {
  if (!/^\d+$/.test(clabe)) return 'La cuenta CLABE solo puede tener números.';
  if (clabe.length !== 18) return `La cuenta CLABE debe tener 18 dígitos y esta tiene ${clabe.length}.`;
  if (+clabe[17] !== digitoClabe(clabe.slice(0, 17))) return 'El dígito de control no coincide. Hay un número mal escrito.';
  if (!BANCOS[clabe.slice(0, 3)]) return `No conozco el banco con prefijo ${clabe.slice(0, 3)}.`;
  return null;
}

export function aCanonico({ id, de, para, monto, moneda, clabe, motivo, fecha }) {
  const [rail, pais] = ORIGEN[moneda];
  const tasa = TASAS[moneda];
  return {
    payment_id: id, created_at: fecha,
    amount: { value: monto, currency: moneda },
    fx: { source_currency: moneda, target_currency: 'MXN', rate: tasa, local_amount: Math.round(monto * tasa * 100) / 100 },
    origin: { rail }, destination: { rail: 'SPEI' },
    debtor: { name: de, country: pais }, creditor: { name: para, country: 'MX' },
    alias: { type: 'CLABE', value: clabe }, ctgyPurp: motivo,
  };
}

export function aSpei(c) {
  const error = errorClabe(c.alias.value);
  if (error) throw new Error(error);
  return {
    claveRastreo: 'MIPIT' + c.created_at.slice(0, 10).replaceAll('-', '') + c.payment_id.slice(-8),
    institucionContraparte: BANCOS[c.alias.value.slice(0, 3)][1],
    monto: c.fx.local_amount,
    tipoPago: TIPO_PAGO[c.ctgyPurp] ?? 1,
    tipoCuentaBeneficiario: 40,
    nombreOrdenante: c.debtor.name.slice(0, 39),
    nombreBeneficiario: c.creditor.name.slice(0, 39),
    cuentaBeneficiario: c.alias.value,
  };
}

export const banco = (clabe) => BANCOS[clabe.slice(0, 3)]?.[0];

/** Un mismo pago enviado dos veces se procesa una sola vez. */
export function crearProcesador(ahora = () => new Date()) {
  const vistos = new Map();
  let n = 0;
  return (pago) => {
    const llave = JSON.stringify(pago);
    if (vistos.has(llave)) return { ...vistos.get(llave), repetido: true };
    const canonico = aCanonico({ ...pago, id: 'PMT-' + String(n + 1).padStart(8, '0'), fecha: ahora().toISOString() });
    const spei = aSpei(canonico); // si falla, no se guarda
    n++;
    vistos.set(llave, { canonico, spei, repetido: false });
    return vistos.get(llave);
  };
}
