// Lógica de Fluxo: sugerir categoría y saldar cuentas de un grupo.
const PALABRAS = {
  Alimentación: ['mercado','almuerzo','desayuno','comida','cena','restaurante','cafe','pan','pizza','hamburguesa','domicilio','rappi','exito','d1','ara','carulla','tienda','frutas','empanada','arepa','asado','pollo'],
  Transporte: ['uber','didi','taxi','indriver','bus','transmilenio','metro','gasolina','tanqueada','peaje','parqueadero','vuelo','aeropuerto','pasaje','tiquete','avion'],
  Hogar: ['arriendo','administracion','aseo','mueble','arreglo','plomero','lavadora','casa','apartamento','cabaña'],
  Servicios: ['energia','luz','agua','gas','internet','factura','recibo','claro','movistar','tigo'],
  Salud: ['farmacia','drogueria','medico','consulta','eps','odontologo','medicamento','gimnasio','examen'],
  Ocio: ['cine','netflix','spotify','musica','concierto','fiesta','bar','cerveza','juego','viaje','hotel','teatro'],
  Educación: ['curso','universidad','colegio','libro','matricula','clase','ingles','platzi','semestre'],
};
const limpiar = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function sugerirCategoria(descripcion) {
  const texto = limpiar(descripcion);
  if (texto.length < 2) return null;
  const palabras = texto.split(/\s+/);
  for (const [categoria, claves] of Object.entries(PALABRAS))
    for (const c of claves.map(limpiar))
      // Las cortas ("ara") deben coincidir completas; las demás, desde el inicio de una palabra.
      if (palabras.some((p) => (c.length <= 3 ? p === c : p.startsWith(c)))) return categoria;
  return null;
}

/** Reparte en partes iguales y devuelve las transferencias que saldan el grupo. */
export function saldar(personas, gastos) {
  const pagado = new Map(personas.map((p) => [p, 0]));
  for (const g of gastos) pagado.set(g.quien, pagado.get(g.quien) + g.valor);
  const total = [...pagado.values()].reduce((a, b) => a + b, 0);
  const parte = personas.length ? total / personas.length : 0;
  const saldos = personas.map((p) => ({ p, s: pagado.get(p) - parte }));
  const reciben = saldos.filter((x) => x.s > 0.5).sort((a, b) => b.s - a.s);
  const deben = saldos.filter((x) => x.s < -0.5).sort((a, b) => a.s - b.s);
  const transferencias = [];
  let r = 0, d = 0;
  while (r < reciben.length && d < deben.length) {
    const valor = Math.min(reciben[r].s, -deben[d].s);
    if (valor >= 1) transferencias.push({ de: deben[d].p, a: reciben[r].p, valor: Math.round(valor) });
    reciben[r].s -= valor; deben[d].s += valor;
    if (reciben[r].s < 0.5) r++;
    if (deben[d].s > -0.5) d++;
  }
  return { total, parte, transferencias };
}
