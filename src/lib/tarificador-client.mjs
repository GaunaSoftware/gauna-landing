// Interfaz del tarificador privado. No hace peticiones de red ni guarda datos: todo queda en la pestaña.
import {quote, euros as money} from './tarificador.mjs';

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

export function installTarificador(document, window) {
 const catalog = JSON.parse(document.getElementById('tarificador-catalog').textContent);
 const form = document.getElementById('quote-form');
 const lines = document.getElementById('custom-lines');
 const $ = (id) => document.getElementById(id);

 const addLine = () => {
  if (lines.children.length >= 10) return;
  const row = document.createElement('div');
  row.className = 'custom-line';
  row.innerHTML = '<input type="text" maxlength="120" placeholder="Concepto" aria-label="Concepto" data-k="concept">'
   + '<input type="number" min="0" step="0.01" placeholder="€" aria-label="Importe en euros sin IVA" data-k="amount">'
   + '<select aria-label="Periodicidad" data-k="recurring"><option value="">Único</option><option value="1">Mensual</option></select>'
   + '<button type="button" class="icon" aria-label="Quitar concepto">×</button>';
  row.querySelector('button').addEventListener('click', () => { row.remove(); render(); });
  lines.append(row);
  row.querySelector('input').focus();
 };

 const read = () => {
  const data = new FormData(form);
  return {
   client: String(data.get('client') || '').trim(),
   plan: data.get('plan'), billing: data.get('billing'),
   full: data.get('mode') === 'full',
   blocks: data.getAll('block').map(String),
   integration: data.get('integration') === 'on',
   integrationAmount: String(data.get('integrationAmount') ?? ''),
   storageBlocks: data.get('storageBlocks'),
   extraUsers: data.get('extraUsers'),
   discount: data.get('discount'),
   notes: String(data.get('notes') || '').trim(),
   showInternal: data.get('showInternal') === 'on',
   customLines: [...lines.children].map((row) => ({
    concept: row.querySelector('[data-k=concept]').value,
    amount: row.querySelector('[data-k=amount]').value,
    recurring: row.querySelector('[data-k=recurring]').value === '1',
   })),
  };
 };

 let lastPlan = null;
 const render = () => {
  const input = read();
  const plan = catalog.plans.find((item) => item.id === input.plan);
  // Al cambiar de tarifa se propone su importe de integración por defecto.
  if (plan.id !== lastPlan) {
   form.integrationAmount.value = plan.integration ? String(plan.integration / 100) : '';
   input.integrationAmount = form.integrationAmount.value;
   $('block-list').innerHTML = plan.blocks.map((b) => `<label class="block-row"><span><input type="checkbox" name="block" value="${esc(b.id)}" /> ${esc(b.label)}</span><span>+${esc(money(b.monthly))}/mes</span></label>`).join('');
   input.blocks = [];
   lastPlan = plan.id;
  }
  const q = quote(catalog, input);
  const annual = q.billing === 'annual';
  const included = q.full && plan.integrationInFull;
  form.querySelector('[data-for=mode]').hidden = !plan.full;
  $('mode-hint').textContent = plan.full ? 'Base ' + money(plan.base) + '/mes · completo ' + money(plan.full) + '/mes.' : '';
  form.querySelector('[data-for=blocks]').hidden = !plan.blocks.length || input.full;
  $('blocks-hint').textContent = q.fullIsCheaper ? 'Con estos bloques sale más barato el plan completo (' + money(plan.full) + '/mes).' : '';
  $('blocks-hint').className = 'hint' + (q.fullIsCheaper ? ' warn' : '');
  form.querySelector('[data-for=integration]').hidden = !plan.integration;
  form.integration.disabled = form.integrationAmount.disabled = included;
  $('integration-hint').textContent = included ? 'Incluida en el plan completo.' : 'Tarifa: ' + money(plan.integration) + '. Puedes ajustarla o quitarla.';
  form.querySelector('[data-for=extras]').hidden = !plan.storage;
  form.querySelector('[data-for=users]').hidden = !plan.includedUsers;
  $('users-hint').textContent = plan.includedUsers ? `Incluye ${plan.includedUsers} usuarios de oficina. Cada extra: ${money(catalog.extras.user.monthly)}/mes. Los chóferes no cuentan.` : '';
  $('users-hint').hidden = !plan.includedUsers;

  $('out-plan').textContent = plan.name;
  $('out-client').textContent = input.client ? 'Para ' + input.client : 'Cliente sin indicar';
  $('out-plan').textContent = plan.name + (q.full ? ' completo' : '');
  $('out-summary').textContent = plan.summary + (q.full && plan.fullSummary ? ' ' + plan.fullSummary : '');
  $('out-origin').textContent = q.discount ? 'Descuento comercial ' + q.discount + ' % (no se imprime)' : '';
  $('out-origin').hidden = !q.discount;

  const per = annual ? '/año' : '/mes';
  $('out-kpis').innerHTML = [
   ['main', annual ? 'Suscripción anual' : 'Cuota mensual', money(annual ? q.subscription.annual : q.subscription.monthly), annual ? 'Equivale a ' + money(q.subscription.monthlyEquivalent) + '/mes + IVA' : '+ IVA'],
   ['', 'Primer pago', money(q.firstPayment.net), money(q.firstPayment.total) + ' con IVA'],
   ['', 'Total primer año', money(q.firstYear.net), money(q.firstYear.total) + ' con IVA'],
  ].map(([cls, label, value, note]) => `<div class="kpi ${cls}"><small>${esc(label)}</small><strong>${esc(value)}</strong><span>${esc(note)}</span></div>`).join('');

  const rows = [];
  const list = annual ? q.list.annual : q.list.monthly;
  const sub = annual ? q.subscription.annual : q.subscription.monthly;
  if (input.showInternal && q.discount) {
   rows.push([`Suscripción ${plan.name} (precio de tarifa) ${per}`, money(list)]);
   rows.push([`Descuento comercial ${q.discount} %`, '−' + money(list - sub)]);
  }
  const cycle = annual ? '(pago anual, −' + catalog.annualDiscount + ' %)' : '(pago mensual)';
  if (q.blocks.length) {
   rows.push([`${plan.name}, base /mes`, money(plan.base)]);
   for (const b of q.blocks) rows.push([`Bloque ${b.label} /mes`, money(b.monthly)]);
   rows.push([`Suscripción ${cycle} ${per}`, money(sub)]);
  } else {
   rows.push([`Suscripción ${plan.name}${q.full ? ' completo' : ''} ${cycle} ${per}`, money(sub)]);
  }
  for (const line of q.recurring) rows.push([line.concept + ' /mes', money(line.monthly)]);
  for (const line of q.oneOff) rows.push([line.concept, line.included ? 'Incluida' : money(line.amount)]);
  $('out-lines').innerHTML = rows.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="n">${esc(v)}</td></tr>`).join('');

  const totals = [];
  if (q.extrasMonthly) totals.push(['Ampliaciones y conceptos mensuales', money(q.extrasMonthly) + '/mes']);
  if (q.oneOffTotal) totals.push(['Pagos únicos', money(q.oneOffTotal)]);
  totals.push(['Primer pago (sin IVA)', money(q.firstPayment.net)]);
  totals.push([`IVA (${catalog.vatRate} %)`, money(q.firstPayment.vat)]);
  totals.push(['Primer pago con IVA', money(q.firstPayment.total)]);
  if (!annual && q.annualSaving > 0) totals.push(['Con pago anual ahorraría', money(q.annualSaving) + '/año + IVA']);
  $('out-totals').innerHTML = totals.map(([c, v]) => `<tr${c === 'Primer pago con IVA' ? ' class="total"' : ''}><td>${esc(c)}</td><td class="n">${esc(v)}</td></tr>`).join('');

  $('out-notes-wrap').hidden = !input.notes;
  $('out-notes').textContent = input.notes;

  const conditions = [
   'Incluye ' + plan.storageIncludedGb + ' GB de almacenamiento documental.',
   plan.includedUsers ? `Incluye ${plan.includedUsers} usuarios de oficina; cada usuario extra, ${money(catalog.extras.user.monthly)}/mes. Los chóferes no cuentan como usuarios.` : '',
   'Precios sin IVA salvo donde se indica. IVA aplicable: ' + catalog.vatRate + ' %.',
   annual ? 'Pago anual: un único pago al inicio de cada periodo, con un ' + catalog.annualDiscount + ' % de descuento sobre la suscripción. Las ampliaciones se facturan mensualmente.' : 'Pago mensual. Con pago anual, la suscripción tiene un ' + catalog.annualDiscount + ' % de descuento.',
   plan.storage ? 'Ampliación documental: ' + money(catalog.extras.storage.monthly) + '/mes por cada 100 GB.' : '',
   q.full && plan.id === 'intelligence' ? 'La IA sin límite cubre el uso normal de la empresa según las condiciones de uso razonable de TransGest.' : '',
   !q.full && plan.full ? 'Puedes pasar al plan completo (' + money(plan.full) + '/mes) en cualquier momento.' : '',
   'Las integraciones específicas, los nuevos conectores y los desarrollos a medida se presupuestan aparte.',
   'Propuesta válida durante ' + catalog.validityDays + ' días desde su fecha.',
  ].filter(Boolean);
  $('out-conditions').innerHTML = conditions.map((c) => `<li>${esc(c)}</li>`).join('');
  return {q, input, plan, rows, totals};
 };

 form.addEventListener('input', render);
 form.addEventListener('change', render);
 form.addEventListener('submit', (event) => event.preventDefault());
 $('add-line').addEventListener('click', () => { addLine(); render(); });
 $('print').addEventListener('click', () => window.print());
 $('copy').addEventListener('click', async () => {
  const {input, plan, rows, totals} = render();
  const text = [`Propuesta ${plan.name}${input.full && plan.full ? ' completo' : ''}${input.client ? ' para ' + input.client : ''}`, ...rows.map(([c, v]) => `- ${c}: ${v}`), ...totals.map(([c, v]) => `${c}: ${v}`)].join('\n');
  try { await window.navigator.clipboard.writeText(text); $('copied').textContent = 'Copiado'; }
  catch { $('copied').textContent = 'No se pudo copiar'; }
  window.setTimeout(() => { $('copied').textContent = ''; }, 2500);
 });
 render();
}
