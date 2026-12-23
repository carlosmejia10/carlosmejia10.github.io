import { sugerirCategoria, saldar } from './gastos.js';
import { errorClabe, banco, crearProcesador, digitoClabe } from './pagos.js';
import { ejecutar } from './pruebas.js';

const $ = (s) => document.querySelector(s);
const plata = (n) => '$' + Math.round(n).toLocaleString('es-CO');
// Todo el texto entra como texto, nunca como HTML.
const el = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };

/* 1. Gastos compartidos */
const personas = ['Ana', 'Luis', 'Marta'];
let gastos = [
  { que: 'Cabaña', valor: 420000, quien: 'Ana' },
  { que: 'Mercado', valor: 186000, quien: 'Luis' },
  { que: 'Gasolina y peajes', valor: 144000, quien: 'Ana' },
];
const fg = $('#f-gasto');
function pintarGastos() {
  $('#gastos').replaceChildren(...gastos.map((g, i) => el('li', {},
    el('span', {}, el('b', { textContent: g.que }), el('small', { textContent: `${g.quien}, ${sugerirCategoria(g.que) ?? 'Otros'}` })),
    el('span', { textContent: plata(g.valor) }),
    el('button', { type: 'button', className: 'x', textContent: '×', ariaLabel: `Quitar ${g.que}`, onclick: () => { gastos.splice(i, 1); pintarGastos(); fg.que.focus(); } }))));
  const { total, parte, transferencias } = saldar(personas, gastos);
  $('#cuentas').replaceChildren(...(transferencias.length
    ? transferencias.map((t) => el('li', {}, el('span', { textContent: `${t.de} le paga a ${t.a}` }), el('b', { textContent: plata(t.valor) })))
    : [el('li', { textContent: total ? 'Están a paz y salvo.' : 'Agrega un gasto para empezar.' })]));
  $('#total').textContent = `Total ${plata(total)}. A cada quien le tocan ${plata(parte)}.`;
  const cat = {};
  for (const g of gastos) { const c = sugerirCategoria(g.que) ?? 'Otros'; cat[c] = (cat[c] ?? 0) + g.valor; }
  $('#cats').replaceChildren(...Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([c, v]) => {
    const barra = el('i'); barra.style.width = (v / total) * 100 + '%';
    return el('li', {}, el('span', { textContent: c }), el('span', { textContent: Math.round((v / total) * 100) + ' %' }), barra);
  }));
}
fg.que.oninput = () => { const c = sugerirCategoria(fg.que.value); $('#sug').textContent = c ? `Categoría sugerida: ${c}` : 'Prueba con “uber”, “pizza” o “concierto”.'; };
fg.onsubmit = (e) => {
  e.preventDefault();
  gastos.push({ que: fg.que.value.trim(), valor: +fg.valor.value, quien: fg.quien.value });
  fg.reset(); fg.que.oninput(); pintarGastos(); fg.que.focus();
};
pintarGastos();

/* 2. Traductor de pagos */
const fp = $('#f-pago');
const procesar = crearProcesador();
const cuentaValida = '012180001234567' + '89';
fp.clabe.value = cuentaValida + digitoClabe(cuentaValida);
const revisar = () => {
  const v = fp.clabe.value.trim(), err = errorClabe(v);
  $('#clabe-msj').textContent = err ?? `Cuenta válida de ${banco(v)}.`;
  fp.clabe.setAttribute('aria-invalid', !!err);
};
fp.clabe.oninput = revisar;
$('#danar').onclick = () => { const v = fp.clabe.value; if (!v) return; fp.clabe.value = v.slice(0, -1) + ((+v.slice(-1) + 1) % 10); revisar(); };
fp.onsubmit = (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(fp));
  const estado = $('#pago-estado');
  try {
    const r = procesar({ ...d, clabe: d.clabe.trim(), monto: +d.monto });
    estado.textContent = r.repetido ? `Pago repetido: no se cobra otra vez. Es el mismo ${r.canonico.payment_id}.` : `Pago ${r.canonico.payment_id} traducido.`;
    $('#j-iso').textContent = JSON.stringify(r.canonico, null, 2);
    $('#j-spei').textContent = JSON.stringify(r.spei, null, 2);
  } catch (err) {
    estado.textContent = 'Pago rechazado. ' + err.message;
    $('#j-spei').textContent = 'No se envió nada a SPEI.';
    $('#j-iso').textContent = 'El pago no pasó la validación.';
  }
};
revisar(); fp.requestSubmit();

/* 3. SQL en el navegador */
const CONSULTAS = [
  ['Gasto por categoría', `SELECT categoria, COUNT(*) AS gastos, SUM(valor) AS total
FROM gastos
GROUP BY categoria
ORDER BY total DESC;`],
  ['Cambio mes a mes', `WITH mensual AS (
  SELECT strftime('%Y-%m', fecha) AS mes, SUM(valor) AS total
  FROM gastos GROUP BY mes
)
SELECT mes, total,
       total - LAG(total) OVER (ORDER BY mes) AS cambio
FROM mensual;`],
  ['Mayor gasto por persona', `SELECT nombre, descripcion, valor
FROM (
  SELECT p.nombre, g.descripcion, g.valor,
         ROW_NUMBER() OVER (PARTITION BY p.id ORDER BY g.valor DESC) AS puesto
  FROM gastos g JOIN personas p ON p.id = g.persona_id
)
WHERE puesto = 1;`],
];
const DATOS = `CREATE TABLE personas(id INTEGER PRIMARY KEY, nombre TEXT NOT NULL);
CREATE TABLE gastos(id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, descripcion TEXT NOT NULL, valor INTEGER NOT NULL CHECK(valor > 0), categoria TEXT NOT NULL, persona_id INTEGER NOT NULL REFERENCES personas(id));
INSERT INTO personas VALUES (1,'Ana'),(2,'Luis'),(3,'Marta');
INSERT INTO gastos(fecha,descripcion,valor,categoria,persona_id) VALUES
('2026-10-01','Mercado',186000,'Alimentación',1),('2026-10-05','Energía y agua',148000,'Servicios',2),('2026-10-09','Cine',42000,'Ocio',3),('2026-10-12','Tanqueada',96000,'Transporte',2),('2026-10-21','Concierto',110000,'Ocio',1),
('2026-11-01','Mercado',201000,'Alimentación',1),('2026-11-04','Farmacia',38500,'Salud',3),('2026-11-11','Curso de inglés',120000,'Educación',2),('2026-11-13','Pizza',54000,'Alimentación',3),('2026-11-24','Audífonos',129000,'Tecnología',2),
('2026-12-01','Mercado',173000,'Alimentación',1),('2026-12-06','Uber',17800,'Transporte',3),('2026-12-07','Internet',89900,'Servicios',2),('2026-12-14','Camisa',89000,'Ropa',3),('2026-12-20','Asado',92000,'Alimentación',1);`;
const sql = $('#sql'), salida = $('#sql-out'), msj = $('#sql-msj');
let motor;
const cargar = () => motor ??= new Promise((ok, mal) => document.head.append(el('script', { src: 'demos/sqljs/sql-wasm.js', onload: ok, onerror: () => mal(new Error('no se pudo cargar SQLite')) })))
  .then(() => window.initSqlJs({ locateFile: (f) => 'demos/sqljs/' + f })).catch((e) => { motor = null; throw e; });
async function consultar() {
  const boton = $('#sql-run'); boton.disabled = true; msj.textContent = 'Ejecutando…';
  try {
    const SQL = await cargar();
    const db = new SQL.Database(); // base nueva cada vez: nada de lo que escribas la daña
    try {
      db.run(DATOS);
      const t = performance.now(), [r] = db.exec(sql.value).slice(-1), ms = performance.now() - t;
      if (!r) { salida.replaceChildren(); msj.textContent = 'La consulta no devolvió filas.'; return; }
      const filas = r.values.slice(0, 50);
      salida.replaceChildren(el('table', {},
        el('thead', {}, el('tr', {}, ...r.columns.map((c) => el('th', { scope: 'col', textContent: c })))),
        el('tbody', {}, ...filas.map((f) => el('tr', {}, ...f.map((v) => el('td', { textContent: v === null ? '–' : typeof v === 'number' ? v.toLocaleString('es-CO') : v, className: typeof v === 'number' ? 'n' : '' })))))));
      msj.textContent = `${r.values.length} filas en ${ms.toFixed(1)} ms${r.values.length > 50 ? '. Se muestran 50.' : '.'}`;
    } finally { db.close(); }
  } catch (e) { salida.replaceChildren(); msj.textContent = 'Error: ' + e.message; } finally { boton.disabled = false; }
}
$('#sql-pre').append(...CONSULTAS.map(([n, q], i) => el('button', { type: 'button', textContent: n, ariaPressed: String(!i), onclick: (e) => {
  sql.value = q; for (const b of e.target.parentNode.children) b.ariaPressed = String(b === e.target); consultar();
} })));
sql.value = CONSULTAS[0][1];
$('#sql-run').onclick = consultar;
new IntersectionObserver((x, o) => { if (x.some((i) => i.isIntersecting)) { o.disconnect(); consultar(); } }, { rootMargin: '200px' }).observe(sql);

/* 4. Pruebas */
$('#test-run').onclick = () => {
  const t = performance.now(), r = ejecutar(), ms = performance.now() - t, ok = r.filter((x) => x.ok).length;
  $('#test-msj').textContent = `${ok} de ${r.length} pruebas pasaron en ${ms.toFixed(1)} ms.`;
  $('#test-out').replaceChildren(...r.map((x) => el('li', { className: x.ok ? 'ok' : 'mal', textContent: x.nombre + (x.ok ? '' : `: ${x.error}`) })));
};
