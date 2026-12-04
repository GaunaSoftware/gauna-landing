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
 return `${amount < 0 ? '-' : ''}${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec} €`;
};

/** Módulos que se pueden contratar con un plan, con su precio para ese plan. */
export function modulesFor(catalog, plan) {
 return catalog.modules
  .filter((m) => m.plans.includes(plan.id) || (plan.id === 'autonomo' && m.autonomoMonthly))
  .map((m) => ({...m, monthly: plan.id === 'autonomo' ? m.autonomoMonthly : m.monthly}));
}

/** Implantación de tarifa según el plan. */
export function setupFor(catalog, plan) {
 if (!plan.setup) return 0;
 return catalog.setup[plan.id] ?? 0;
}

/** Texto de lo que incluye la implantación del plan. */
export function setupConcept() {
 return 'Implantación: configuración, alta de datos desde plantilla y formación online';
}

/** Almacenamiento orientativo: GB acumulados y bloques extra necesarios al final de cada año. */
export function storageEstimate(catalog, plan, vehicles) {
 const block = catalog.extras.storage.gb;
 const year = (n) => {
  const gb = Math.round(vehicles * catalog.gbPerVehicleYear * n);
  return {gb, blocks: Math.max(0, Math.ceil((gb - plan.storageIncludedGb) / block))};
 };
 return {year1: year(1), year2: year(2)};
}

/**
 * @param catalog tarificadorCatalog
 * @param input {plan, billing:'monthly'|'annual', vehicles, full:boolean, modules:[ids], extraUsers,
 *   storageBlocks, setup:boolean, setupAmount?:string, trainingDays, integration:boolean,
 *   discount (% comercial sobre las cuotas), customLines:[{concept, amount, recurring:boolean}]}
 */
/**
 * Lo que impide emitir la propuesta: límites del plan que no se cumplen (por ejemplo, Autónomo con más vehículos
 * o usuarios de los que admite). Con algún problema no se puede sacar el PDF ni guardar en HubSpot.
 */
export function quoteProblems(catalog, input = {}) {
 const plan = catalog.plans.find((item) => item.id === input.plan) || catalog.plans[0];
 const problems = [];
 const vehicles = int(input.vehicles, 0, 5000);
 if (plan.vehicles && vehicles > plan.vehicles) problems.push(`${plan.name} admite hasta ${plan.vehicles} vehículos y la propuesta tiene ${vehicles}. Elige Go o un plan superior.`);
 const users = int(input.officeUsers, 0, 5000);
 if (plan.includedUsers && !plan.extraUsers && users > plan.includedUsers) problems.push(`${plan.name} admite hasta ${plan.includedUsers} usuarios de oficina y la propuesta tiene ${users}. Elige Go o un plan superior.`);
 return problems;
}

export function quote(catalog, input = {}) {
 const plan = catalog.plans.find((item) => item.id === input.plan) || catalog.plans[0];
 const billing = input.billing === 'annual' ? 'annual' : 'monthly';
 const annual = billing === 'annual';
 const discount = percent(input.discount);
 const vehicles = int(input.vehicles, 0, 5000);

 // Cuotas de tarifa (al mes).
 const fees = [];
 const pack = Boolean(plan.pack) && input.pack !== false;
 const available = modulesFor(catalog, plan).filter((m) => !m.soon);
 const wanted = new Set(Array.isArray(input.modules) ? input.modules : []);
 const chosen = available.filter((m) => wanted.has(m.id));
 const looseMonthly = plan.base + (pack ? plan.pack : 0) + chosen.reduce((sum, m) => sum + m.monthly, 0);
 // El completo hace de tope: si se pide o si los módulos sueltos llegan a su precio, se cobra el completo.
 const full = Boolean(plan.full) && (input.full === true || looseMonthly >= plan.full);
 const modules = full ? available : chosen;
 if (full) {
  fees.push({concept: `${plan.name} completo (todos los módulos del plan)`, monthly: plan.full});
 } else {
  fees.push({concept: `${plan.name}, cuota base`, monthly: plan.base});
  if (pack) fees.push({concept: 'Pack Flota: app del chófer (chóferes ilimitados), DeCA y eCMR', monthly: plan.pack});
  for (const m of modules) fees.push({concept: `Módulo ${m.label}`, monthly: m.monthly});
 }
 const users = plan.extraUsers ? int(input.extraUsers, 0, 500) : 0;
 if (users) fees.push({concept: `${catalog.extras.user.label} × ${users}`, monthly: users * catalog.extras.user.monthly});
 const storageBlocks = int(input.storageBlocks, 0, 100);
 if (storageBlocks) fees.push({concept: `${catalog.extras.storage.label} × ${storageBlocks}`, monthly: storageBlocks * catalog.extras.storage.monthly});

 const listMonthly = fees.reduce((sum, line) => sum + line.monthly, 0);
 // Autónomo sin módulos tiene un precio anual cerrado; el resto, −10 % sobre doce cuotas.
 const fixedAnnual = plan.annualFixed && fees.length === 1;
 const listAnnual = fixedAnnual ? plan.annualFixed : Math.round(listMonthly * 12 * (100 - catalog.annualDiscount) / 100);
 const keep = (amount) => Math.round(amount * (100 - discount) / 100);
 const monthly = keep(listMonthly);
 const annualFee = keep(listAnnual);
 const feesYear = annual ? annualFee : monthly * 12;

 // Conceptos propios mensuales (sin descuentos) y pagos únicos.
 const recurring = [];
 const oneOff = [];
 if (plan.setup && input.setup !== false) {
  const amount = input.setupAmount === undefined || input.setupAmount === '' ? setupFor(catalog, plan) : cents(input.setupAmount);
  oneOff.push({concept: setupConcept(), amount});
 }
 // Autónomo no tiene implantación ni formación presencial (se da de alta en la web).
 const days = plan.setup ? int(input.trainingDays, 0, 30) : 0;
 if (days) {
  const t = catalog.training;
  const extra = Math.max(0, days - t.includedDays);
  oneOff.push({concept: `Formación presencial en vuestras instalaciones (${days === 1 ? '1 jornada' : Math.min(days, t.includedDays) + ' jornadas'})`, amount: t.amount});
  if (extra) oneOff.push({concept: `Jornadas de formación presencial adicionales (${extra})`, amount: extra * t.extraDay});
 }
 if (input.integration === true) oneOff.push({concept: catalog.integration.label, amount: catalog.integration.amount});
 for (const line of Array.isArray(input.customLines) ? input.customLines.slice(0, 10) : []) {
  const concept = String(line?.concept ?? '').trim().slice(0, 120);
  const amount = cents(line?.amount);
  if (!concept || !amount) continue;
  if (line.recurring) recurring.push({concept, monthly: amount});
  else oneOff.push({concept, amount});
 }
 const customMonthly = recurring.reduce((sum, line) => sum + line.monthly, 0);
 const oneOffTotal = oneOff.reduce((sum, line) => sum + line.amount, 0);

 const renewal = feesYear + customMonthly * 12;
 const firstYear = renewal + oneOffTotal;
 const firstPayment = (annual ? annualFee : monthly) + customMonthly + oneOffTotal;
 const vat = (amount) => Math.round(amount * catalog.vatRate / 100);
 const withVat = (net) => ({net, vat: vat(net), total: net + vat(net)});

 // Renovación si el año 2 necesita más almacenamiento del contratado (estimación por vehículos).
 const storage = storageEstimate(catalog, plan, vehicles);
 const growthBlocks = vehicles ? Math.max(0, storage.year2.blocks - storageBlocks) : 0;
 const growthMonthly = keep(growthBlocks * catalog.extras.storage.monthly);
 const renewalWithGrowth = renewal + (annual ? Math.round(growthMonthly * 12 * (100 - catalog.annualDiscount) / 100) : growthMonthly * 12);

 return {
  plan, billing, discount, vehicles, pack, modules, users, storageBlocks, full, looseMonthly,
  fullSaving: full ? Math.max(0, looseMonthly - plan.full) : 0,
  fees, list: {monthly: listMonthly, annual: listAnnual},
  subscription: {monthly, annual: annualFee, monthlyEquivalent: Math.round(annualFee / 12), year: feesYear},
  annualSaving: monthly * 12 - annualFee,
  recurring, customMonthly, oneOff, oneOffTotal,
  storage, growthBlocks, renewalWithGrowth,
  firstPayment: withVat(firstPayment),
  firstYear: withVat(firstYear),
  renewal: withVat(renewal),
 };
}
