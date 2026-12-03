// Cálculo de propuestas del tarificador privado. Sin precios propios: recibe el catálogo del servidor.
// Todo en céntimos de euro. Funciona igual en Node (pruebas) y en el navegador.

const int = (value, min = 0, max = 999) => {
 const n = Math.floor(Number(value));
 return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
const cents = (value) => {
 // Acepta «1500.5» (campo numérico) y «1.500,50» (escrito a mano).
 const text = String(value ?? '').trim().replace(/\s|€/g, '');
 const n = Math.round(Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text) * 100);
 return Number.isFinite(n) && n > 0 ? Math.min(n, 100000000) : 0;
};
const percent = (value) => {
 const n = Number(String(value ?? '').replace(',', '.'));
 return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
};

export {cents as parseEuros};

// Formato español: 1.723,80 € (punto de miles también con cuatro cifras).
export const euros = (amount) => {
 const [whole, dec] = (Math.abs(amount) / 100).toFixed(2).split('.');
 return `${amount < 0 ? '-' : ''}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec}\u00a0€`;
};

/**
 * @param catalog tarificadorCatalog
 * @param input {plan, origin:'directa'|'canal', billing:'monthly'|'annual', integration:boolean,
 *   integrationAmount?:string, aiBlocks, storageBlocks, discount (% sobre la suscripción),
 *   customLines:[{concept, amount, recurring:boolean}]}
 */
export function quote(catalog, input = {}) {
 const plan = catalog.plans.find((item) => item.id === input.plan) || catalog.plans[0];
 const origin = input.origin === 'canal' ? 'canal' : 'directa';
 const billing = input.billing === 'annual' ? 'annual' : 'monthly';
 const price = plan.prices[origin];
 const discount = percent(input.discount);
 const keep = (amount) => Math.round(amount * (100 - discount) / 100);

 const monthlyList = price.monthly;
 const annualList = price.annual;
 const subscriptionMonthly = keep(monthlyList);
 const subscriptionAnnual = keep(annualList);

 const recurring = [];
 if (plan.extras) {
  const ai = int(input.aiBlocks, 0, 50), storage = int(input.storageBlocks, 0, 50);
  // Las consultas de IA extra solo existen en la tarifa que incluye IA.
  if (ai && plan.aiQueries) recurring.push({concept: `${catalog.extras.ai.label} × ${ai}`, monthly: ai * catalog.extras.ai.monthly});
  if (storage) recurring.push({concept: `${catalog.extras.storage.label} × ${storage}`, monthly: storage * catalog.extras.storage.monthly});
 }
 const oneOff = [];
 if (plan.integrationIncluded) {
  oneOff.push({concept: 'Integración estándar', amount: 0, included: true});
 } else if (plan.integration && input.integration !== false) {
  const amount = input.integrationAmount === undefined || input.integrationAmount === '' ? plan.integration : cents(input.integrationAmount);
  oneOff.push({concept: 'Integración estándar (pago único)', amount});
 }
 for (const line of Array.isArray(input.customLines) ? input.customLines.slice(0, 10) : []) {
  const concept = String(line?.concept ?? '').trim().slice(0, 120);
  const amount = cents(line?.amount);
  if (!concept || !amount) continue;
  if (line.recurring) recurring.push({concept, monthly: amount});
  else oneOff.push({concept, amount});
 }

 const extrasMonthly = recurring.reduce((sum, line) => sum + line.monthly, 0);
 const oneOffTotal = oneOff.reduce((sum, line) => sum + line.amount, 0);
 const subscriptionYear = billing === 'annual' ? subscriptionAnnual : subscriptionMonthly * 12;
 const firstPayment = (billing === 'annual' ? subscriptionAnnual : subscriptionMonthly) + extrasMonthly + oneOffTotal;
 const firstYear = subscriptionYear + extrasMonthly * 12 + oneOffTotal;
 const vat = (amount) => Math.round(amount * catalog.vatRate / 100);
 const annualSaving = subscriptionMonthly * 12 - subscriptionAnnual;

 return {
  plan, origin, billing, discount,
  list: {monthly: monthlyList, annual: annualList},
  subscription: {monthly: subscriptionMonthly, annual: subscriptionAnnual, monthlyEquivalent: Math.round(subscriptionAnnual / 12), year: subscriptionYear},
  recurring, extrasMonthly, oneOff, oneOffTotal,
  annualSaving,
  firstPayment: {net: firstPayment, vat: vat(firstPayment), total: firstPayment + vat(firstPayment)},
  firstYear: {net: firstYear, vat: vat(firstYear), total: firstYear + vat(firstYear)},
 };
}
