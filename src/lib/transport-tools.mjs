// Herramientas gratuitas de gauna.es (03/12/2026). Funciones puras: se usan en el navegador y en las pruebas.

/**
 * Coeficiente C de la condición 3.4 del anexo de la Orden FOM/1882/2012, en la redacción del
 * Real Decreto-ley 9/2026: depende del tipo de vehículo y del precio medio semanal del gasóleo
 * antes de impuestos el día del transporte (€/l).
 */
export const FUEL_COEFFICIENTS = {
 a: {label: 'MMA igual o superior a 20.000 kg (salvo obras)', tiers: [[0.85, 0.3], [1.40, 0.4], [Infinity, 0.5]]},
 b: {label: 'MMA entre 3.500 y 20.000 kg (salvo obras)', tiers: [[0.95, 0.2], [1.80, 0.3], [Infinity, 0.4]]},
 c: {label: 'Vehículos de obras de más de 3.500 kg', tiers: [[0.75, 0.2], [1.45, 0.3], [Infinity, 0.4]]},
 d: {label: 'MMA hasta 3.500 kg', tiers: [[0.70, 0.1], [1.95, 0.2], [Infinity, 0.3]]},
};

export const num = (value) => {
 const text = String(value ?? '').trim().replace(/\s|€/g, '');
 const n = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text);
 return Number.isFinite(n) ? n : NaN;
};

export function fuelCoefficient(vehicle, preTaxPrice) {
 const table = FUEL_COEFFICIENTS[vehicle];
 if (!table || !(preTaxPrice >= 0)) return null;
 return table.tiers.find(([limit]) => preTaxPrice < limit)[1];
}

/**
 * Semana del precio oficial (09/12/2026): el Ministerio publica un precio medio por semana, de martes a lunes,
 * con la fecha del lunes en que termina. Devuelve ese lunes (AAAA-MM-DD) o null.
 */
export function fuelWeek(date) {
 const m = String(date ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return null;
 const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
 if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== `${m[1]}-${m[2]}-${m[3]}`) return null;
 d.setUTCDate(d.getUTCDate() + (8 - d.getUTCDay()) % 7);
 return d.toISOString().slice(0, 10);
}
/** Primer día con la fórmula del Real Decreto-ley 9/2026. */
export const RDL_9_2026 = '2026-04-16';

/**
 * Revisión del precio por variación del gasóleo: ΔP = P × C × G / 100.
 * G = variación porcentual del precio medio semanal entre la contratación y la realización.
 * Se aplica si |G| ≥ umbral (5 % o el pactado por escrito) o, en transporte continuado, siempre.
 */
/** Devolución parcial del gasóleo profesional (€/l): la ley manda calcular G sin ella en los vehículos con derecho (7,5 t o más). Las ayudas extraordinarias no cuentan. */
export const PROFESSIONAL_REFUND = 0.049;

export function fuelRevision({vehicle, price, fuelAtContract, fuelAtTransport, preTaxAtTransport, threshold = 5, continuous = false, contractDate = '', transportDate = '', professionalRefund = false}) {
 // Fechas (opcionales): G compara la semana en que se pactó el precio con la del transporte.
 const contractWeek = fuelWeek(contractDate), transportWeek = fuelWeek(transportDate);
 const dates = {contractWeek, transportWeek, sameWeek: !!contractWeek && contractWeek === transportWeek,
  datesReversed: !!contractWeek && !!transportWeek && transportDate < contractDate, beforeRdl: !!transportWeek && transportDate < RDL_9_2026};
 const P = num(price), F0 = num(fuelAtContract), F1 = num(fuelAtTransport), pre = num(preTaxAtTransport);
 const limit = Math.min(5, Math.max(0, num(threshold)));
 if (dates.sameWeek || dates.datesReversed) return {ok: true, ...dates, G: 0, C: null, applies: false, delta: 0, newPrice: P > 0 ? P : 0, threshold: 5};
 if (!(P > 0) || !(F0 > 0) || !(F1 > 0) || !(pre > 0) || !FUEL_COEFFICIENTS[vehicle]) return {ok: false, ...dates};
 const refund = professionalRefund ? PROFESSIONAL_REFUND : 0;
 if (!(F0 - refund > 0) || !(F1 - refund > 0)) return {ok: false, ...dates};
 const G = ((F1 - refund) - (F0 - refund)) / (F0 - refund) * 100;
 const C = fuelCoefficient(vehicle, pre);
 const applies = Boolean(continuous) || Math.abs(G) >= (Number.isFinite(limit) ? limit : 5) - 1e-9;
 const delta = applies ? P * C * G / 100 : 0;
 return {ok: true, ...dates, G, C, applies, delta, newPrice: P + delta, threshold: Number.isFinite(limit) ? limit : 5};
}

/** Coste por kilómetro de un vehículo: costes fijos anuales repartidos entre los km y costes variables por km. */
export function costPerKm(input) {
 const v = (key) => { const n = num(input[key]); return Number.isFinite(n) && n > 0 ? n : 0; };
 const years = v('years') || 1;
 const fixed = {
  amortization: Math.max(0, v('purchase') - v('residual')) / years,
  financing: v('financing'),
  driver: v('driver'),
  allowances: v('allowances'),
  insurance: v('insurance'),
  taxes: v('taxes'),
  overhead: v('overhead'),
 };
 const fixedTotal = Object.values(fixed).reduce((sum, value) => sum + value, 0);
 const km = v('km');
 const variable = {
  fuel: v('consumption') / 100 * v('fuelPrice'),
  adblue: v('adblue'),
  tyres: v('tyres'),
  maintenance: v('maintenance'),
  tolls: v('tolls'),
 };
 const variablePerKm = Object.values(variable).reduce((sum, value) => sum + value, 0);
 if (!(km > 0)) return {ok: false, fixed, fixedTotal, variable, variablePerKm};
 const fixedPerKm = fixedTotal / km;
 const perKm = fixedPerKm + variablePerKm;
 const annual = fixedTotal + variablePerKm * km;
 const days = v('days');
 const margin = Math.min(90, v('margin'));
 return {ok: true, fixed, fixedTotal, variable, variablePerKm, fixedPerKm, perKm, annual,
  perDay: days ? annual / days : null, priceWithMargin: perKm / (1 - margin / 100), margin};
}

/** «4:30», «4,5» o «4.5» → horas en decimal. */
export function hours(value) {
 const text = String(value ?? '').trim();
 if (!text) return 0;
 const hm = text.match(/^(\d{1,3}):([0-5]?\d)$/);
 if (hm) return Number(hm[1]) + Number(hm[2]) / 60;
 const n = num(text);
 return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Tiempos de conducción del Reglamento (CE) 561/2006: 9 h al día (10 h dos veces por semana),
 * 56 h a la semana, 90 h en dos semanas consecutivas y pausa de 45 min tras 4 h 30 min.
 */
export const DRIVING_RULES = {daily: 9, extended: 10, extensionsPerWeek: 2, weekly: 56, fortnight: 90, beforeBreak: 4.5};
export function drivingTime({today, extensionsUsed = 0, week, previousWeek, sinceBreak}) {
 const r = DRIVING_RULES;
 const t = hours(today), w = Math.max(hours(week), t), p = hours(previousWeek), s = hours(sinceBreak);
 const used = Math.min(r.extensionsPerWeek, Math.max(0, Math.floor(num(extensionsUsed) || 0)));
 const canExtend = used < r.extensionsPerWeek;
 const dailyLimit = canExtend ? r.extended : r.daily;
 const left = {
  day: Math.max(0, dailyLimit - t),
  dayWithoutExtension: Math.max(0, r.daily - t),
  week: Math.max(0, r.weekly - w),
  fortnight: Math.max(0, r.fortnight - (p + w)),
 };
 const today_ = Math.min(left.day, left.week, left.fortnight);
 const limitedBy = today_ === left.fortnight && left.fortnight < left.day && left.fortnight <= left.week ? 'fortnight' : today_ === left.week && left.week < left.day ? 'week' : 'day';
 return {canExtend, dailyLimit, left, leftToday: today_, leftWithoutExtension: Math.min(left.dayWithoutExtension, left.week, left.fortnight), limitedBy,
  untilBreak: Math.max(0, r.beforeBreak - s), breakNow: s >= r.beforeBreak, nextWeekMax: Math.max(0, Math.min(r.weekly, r.fortnight - w))};
}

/**
 * Palets que caben en el suelo de la caja: filas de una orientación y de la otra, buscando el máximo.
 * Medidas en metros. La holgura se descuenta del ancho y del largo útiles.
 */
export function palletsFit({length, width, palletLength, palletWidth, gap = 0, layers = 1, palletWeight = 0, maxPayload = 0}) {
 const L = num(length) - (num(gap) || 0), W = num(width) - (num(gap) || 0), a = num(palletLength), b = num(palletWidth);
 if (!(L > 0) || !(W > 0) || !(a > 0) || !(b > 0)) return {ok: false};
 const eps = 1e-9;
 const perRowA = Math.floor(W / b + eps), depthA = a; // lado largo del palet a lo largo de la caja
 const perRowB = Math.floor(W / a + eps), depthB = b; // lado largo del palet a lo ancho
 let best = {count: 0, rowsA: 0, rowsB: 0};
 for (let k = 0; k * depthA <= L + eps; k++) {
  const m = perRowB > 0 ? Math.floor((L - k * depthA) / depthB + eps) : 0;
  const count = k * perRowA + m * perRowB;
  if (count > best.count || (count === best.count && k > best.rowsA)) best = {count, rowsA: k, rowsB: m};
 }
 const floor = best.count;
 const stacked = floor * Math.max(1, Math.floor(num(layers) || 1));
 const w = num(palletWeight), max = num(maxPayload);
 const byWeight = w > 0 && max > 0 ? Math.floor(max / w + eps) : null;
 return {ok: true, floor, stacked, perRowA, perRowB, rowsA: best.rowsA, rowsB: best.rowsB,
  usedLength: best.rowsA * depthA + best.rowsB * depthB, byWeight, total: byWeight === null ? stacked : Math.min(stacked, byWeight)};
}

/** Rentabilidad de un porte: coste de todos los km (cargados y en vacío) más gastos del viaje, frente al precio. */
export function tripProfit({price, loadedKm, emptyKm, costPerKm, tolls, other, targetMargin}) {
 const P = num(price), lk = num(loadedKm), ek = Math.max(0, num(emptyKm) || 0), c = num(costPerKm);
 if (!(P >= 0) || !(lk > 0) || !(c > 0)) return {ok: false};
 const extras = Math.max(0, num(tolls) || 0) + Math.max(0, num(other) || 0);
 const km = lk + ek;
 const cost = km * c + extras;
 const profit = P - cost;
 const target = Math.min(90, Math.max(0, num(targetMargin) || 0));
 return {ok: true, km, cost, profit, margin: P > 0 ? profit / P * 100 : null, perLoadedKm: P / lk, perKm: P / km,
  emptyShare: ek / km * 100, minPrice: cost / (1 - target / 100), target};
}
