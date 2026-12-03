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
 * Revisión del precio por variación del gasóleo: ΔP = P × C × G / 100.
 * G = variación porcentual del precio medio semanal entre la contratación y la realización.
 * Se aplica si |G| ≥ umbral (5 % o el pactado por escrito) o, en transporte continuado, siempre.
 */
export function fuelRevision({vehicle, price, fuelAtContract, fuelAtTransport, preTaxAtTransport, threshold = 5, continuous = false}) {
 const P = num(price), F0 = num(fuelAtContract), F1 = num(fuelAtTransport), pre = num(preTaxAtTransport);
 const limit = Math.min(5, Math.max(0, num(threshold)));
 if (!(P > 0) || !(F0 > 0) || !(F1 > 0) || !(pre > 0) || !FUEL_COEFFICIENTS[vehicle]) return {ok: false};
 const G = (F1 - F0) / F0 * 100;
 const C = fuelCoefficient(vehicle, pre);
 const applies = Boolean(continuous) || Math.abs(G) >= (Number.isFinite(limit) ? limit : 5) - 1e-9;
 const delta = applies ? P * C * G / 100 : 0;
 return {ok: true, G, C, applies, delta, newPrice: P + delta, threshold: Number.isFinite(limit) ? limit : 5};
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
