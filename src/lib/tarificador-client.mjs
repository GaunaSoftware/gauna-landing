// Interfaz del tarificador privado. No guarda datos: todo queda en la pestaña. Solo envía la oferta a HubSpot
// cuando el comercial pulsa «Guardar en HubSpot» (a /tarificador/hubspot, con la misma clave de acceso).
import {quote, quoteProblems, euros as money, modulesFor, setupFor} from './tarificador.mjs';

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const gb = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} GB`;


// PDF de la oferta con el estilo de las presentaciones de la casa (diapositivas de 960×540).
// Texto del plan completo: nombra los módulos que incluye para que el cliente vea qué lleva.
function fullText(catalog, plan) {
 const mods = modulesFor(catalog, plan).filter((m) => !m.soon);
 const names = mods.map((m) => m.label.replace(/ \(.*\)$/, '')).map((n) => /[A-Z]/.test(n.split(' ')[0].slice(1)) ? n : n.charAt(0).toLowerCase() + n.slice(1));
 const list = names.join(', '); // sin «y» final: varias etiquetas ya llevan «y» (nóminas y personal)
 return ` Incluye todos los módulos del plan: ${list}.` + (mods.some((m) => m.id === 'whatsapp') ? ' El consumo de WhatsApp se factura aparte.' : '');
}
const chunk = (list, size) => { const out = []; for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size)); return out.length ? out : [[]]; };
function renderDeck(document, {q, input, plan, rows, totals, conditions, catalog}) {
 const deck = document.getElementById('deck');
 const meta = deck.dataset;
 const annual = q.billing === 'annual';
 const name = plan.name + (q.full ? ' completo' : '');
 const foot = (n) => `<div class="d-foot"><span>TransGest × ${esc(input.client || 'Propuesta')} · ${esc(meta.today)}</span><b>${String(n).padStart(2, '0')}</b></div>`;
 const logo = '<img class="d-logo" src="/media/transgest/transgest-logo-v4-tight.png" alt="TransGest" />';
 const included = [
  plan.vehicles ? `Hasta ${plan.vehicles} vehículos` : 'Vehículos y chóferes ilimitados',
  plan.includedUsers ? `${plan.includedUsers} usuarios de oficina${q.users ? ` + ${q.users} extra` : ''}` : 'Usuarios de oficina ilimitados',
  'App del chófer y eCMR',
  q.modules.some((m) => m.id === 'deca') ? 'DeCA ilimitado' : `${plan.decaIncluded} DeCA al mes`,
  `${plan.storageIncludedGb + q.storageBlocks * catalog.extras.storage.gb} GB de documentos`,
 ];
 const pages = [];
 pages.push(`<section class="d-s d-cover"><div class="d-c1"></div><div class="d-c2"></div>
  <img class="d-wm" src="/media/transgest/transgest-logo-v4-white.png" alt="TransGest" />
  <div class="d-eyebrow">Propuesta económica</div>
  <h1>${esc(name)}</h1>
  <p class="d-sub">${esc(input.client ? 'Para ' + input.client : 'Propuesta para tu empresa')}</p>
  <div class="d-bar"></div>
  <div class="d-pills">${included.slice(0, 4).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
  <div class="d-meta"><div><small>FECHA</small>${esc(meta.today)}</div><div><small>VALIDEZ</small>${esc(meta.validity)} días</div><div><small>EMITIDA POR</small>Gauna Software</div><div class="d-gauna"><span>G</span>Gauna</div></div>
 </section>`);
 const kpi = (cls, label, value, note) => `<div class="d-card ${cls}"><div class="d-lbl">${esc(label)}</div><div class="d-price">${esc(value)}</div><p>${esc(note)}</p></div>`;
 pages.push(`<section class="d-s">${logo}<div class="d-eyebrow">01 · Tu propuesta</div><h2>${esc(name)}</h2>
  <p class="d-lead">${esc(plan.summary)}${q.full ? fullText(catalog, plan) : ''}</p>
  <div class="d-grid d-g3">
   ${kpi('dark', annual ? 'Cuota anual' : 'Cuota mensual', money(annual ? q.subscription.annual : q.subscription.monthly + q.customMonthly), annual ? 'Equivale a ' + money(q.subscription.monthlyEquivalent) + ' al mes + IVA' : '+ IVA')}
   ${kpi('', 'Total primer año', money(q.firstYear.net), money(q.firstYear.total) + ' con IVA')}
   ${kpi('', 'Renovación anual', money(q.renewal.net), money(q.renewal.total) + ' con IVA')}
  </div>
  <div class="d-callout"><span class="k">Incluido</span>${included.map(esc).join(' · ')}</div>
  ${q.modules.length && !q.full ? `<div class="d-callout d-soft2"><span class="k">Módulos</span>${q.modules.map((m) => esc(m.label)).join(' · ')}</div>` : ''}
  ${foot(2)}</section>`);
 const table = (list) => list.map(([c, v, cls]) => `<tr class="${cls || ''}"><td>${esc(c)}</td><td class="r">${esc(v)}</td></tr>`).join('');
 const lines = rows.map(([c, v]) => [c, v]);
 const sums = totals.map(([c, v]) => [c, v, c === 'Primer pago con IVA' ? 'tot' : 'sum']);
 const parts = chunk(lines, 12);
 // Los totales van con la última parte si caben; si no, en una página propia.
 const last = parts[parts.length - 1];
 const totalsApart = last.length + sums.length > 15;
 const desglose = (part, i, count, withTotals) => `<section class="d-s">${logo}<div class="d-eyebrow">02 · Desglose${count > 1 ? ` (${i + 1}/${count})` : ''}</div><h2>${!part.length ? 'Totales' : i ? 'Desglose (continuación)' : 'Qué incluye y cuánto cuesta'}</h2>
   ${part.length ? `<table class="d-table"><thead><tr><th>Concepto</th><th class="r">Importe sin IVA</th></tr></thead><tbody>${table(part)}</tbody></table>` : ''}
   ${withTotals ? `<table class="d-table d-totals${part.length ? '' : ' d-alone'}"><tbody>${table(sums)}</tbody></table>` : ''}${foot(pages.length + 1)}</section>`;
 const count = parts.length + (totalsApart ? 1 : 0);
 parts.forEach((part, i) => pages.push(desglose(part, i, count, !totalsApart && i === parts.length - 1)));
 if (totalsApart) pages.push(desglose([], parts.length, count, true));
 pages.push(`<section class="d-s">${logo}<div class="d-eyebrow">03 · Condiciones</div><h2>Condiciones de la propuesta</h2>
  <ul class="d-ul">${conditions.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
  ${input.notes ? `<div class="d-callout d-amb"><span class="k">Notas</span>${esc(input.notes)}</div>` : ''}
  <div class="d-callout d-dark"><span class="k">Contacto</span>hola@gauna.es · 624 067 213 · gauna.es</div>
  ${foot(pages.length + 1)}</section>`);
 deck.innerHTML = pages.join('');
}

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
   contactName: String(data.get('contactName') || '').trim(),
   contactEmail: String(data.get('contactEmail') || '').trim(),
   contactPhone: String(data.get('contactPhone') || '').trim(),
   plan: data.get('plan'), billing: data.get('billing'),
   vehicles: data.get('vehicles'),
   pack: data.get('pack') === 'on',
   full: data.get('full') === 'on',
   modules: data.getAll('module').map(String),
   extraUsers: data.get('extraUsers'),
   officeUsers: data.get('officeUsers'),
   storageBlocks: data.get('storageBlocks'),
   setup: data.get('setup') === 'on',
   setupAmount: String(data.get('setupAmount') ?? ''),
   trainingDays: data.get('trainingDays'),
   integration: data.get('integration') === 'on',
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
 let lastSetupDefault = null;
 const render = () => {
  const input = read();
  const plan = catalog.plans.find((item) => item.id === input.plan);
  if (plan.id !== lastPlan) {
   const kept = new Set(input.modules);
   $('module-list').innerHTML = modulesFor(catalog, plan).map((m) => `<label class="block-row${m.soon ? ' soon' : ''}"><span><input type="checkbox" name="module" value="${esc(m.id)}"${m.soon ? ' disabled' : kept.has(m.id) ? ' checked' : ''} /> ${esc(m.label)}${m.soon ? ' <em>(cuando esté listo)</em>' : ''}</span><span>+${esc(money(m.monthly))}/mes</span></label>`).join('');
   input.modules = input.modules.filter((id) => modulesFor(catalog, plan).some((m) => m.id === id && !m.soon));
   lastPlan = plan.id;
  }
  // La implantación propuesta sigue al tamaño de la flota mientras no se escriba otro importe.
  const vehicles = Math.max(0, Math.floor(Number(input.vehicles) || 0));
  const setupDefault = String(setupFor(catalog, plan) / 100);
  if (form.setupAmount.value === '' || form.setupAmount.value === lastSetupDefault) {
   form.setupAmount.value = setupDefault;
   input.setupAmount = setupDefault;
  }
  lastSetupDefault = setupDefault;

  const q = quote(catalog, input);
  const annual = q.billing === 'annual';

  form.querySelector('[data-for=pack]').hidden = !plan.pack;
  form.querySelector('[data-for=full]').hidden = !plan.full;
  $('full-hint').textContent = !plan.full ? '' : q.full
   ? (input.full ? `Todos los módulos del plan por ${money(plan.full)}/mes.` : `Los módulos elegidos sumaban ${money(q.looseMonthly)}/mes: se aplica el completo, ${money(plan.full)}/mes, con todos los módulos.`)
   : `Tope del plan: ${money(plan.full)}/mes con todos los módulos. Ahora: ${money(q.looseMonthly)}/mes.`;
  for (const box of form.querySelectorAll('input[name=module]')) box.closest('label').classList.toggle('included', q.full && !box.disabled);
  $('pack-hint').textContent = plan.pack ? `${money(plan.pack)}/mes en este plan. Sin pagar por chófer.` : '';
  form.querySelector('[data-for=users]').hidden = !plan.extraUsers;
  form.querySelector('[data-for=office-users]').hidden = plan.extraUsers || !plan.includedUsers;
  $('users-hint').textContent = plan.includedUsers
   ? `Incluye ${plan.includedUsers} usuarios de oficina${plan.extraUsers ? `; cada extra, ${money(catalog.extras.user.monthly)}/mes` : ''}. Los chóferes no cuentan.`
   : 'Usuarios ilimitados. Los chóferes no cuentan.';
  form.querySelector('[data-for=setup]').hidden = !plan.setup;
  form.setupAmount.disabled = !input.setup;
  $('setup-hint').textContent = `Tarifa: ${money(catalog.setup.go)} en Go y ${money(catalog.setup.pro)} en Pro y Pro Intelligence, con formación online. Formación presencial: ${money(catalog.training.amount)} hasta ${catalog.training.includedDays} jornadas; desde la cuarta, ${money(catalog.training.extraDay)} cada una.`;
  $('vehicles-hint').textContent = plan.vehicles ? `Este plan admite hasta ${plan.vehicles} vehículos.` : 'Vehículos ilimitados: el número solo sirve para la implantación y para estimar el almacenamiento.';
  $('vehicles-hint').className = 'hint' + (plan.vehicles && vehicles > plan.vehicles ? ' warn' : '');
  const s = q.storage;
  $('storage-hint').textContent = vehicles
   ? `Incluye ${gb(plan.storageIncludedGb)}. Estimación con ${vehicles} vehículos: ${gb(s.year1.gb)} al final del año 1 (${s.year1.blocks} bloque${s.year1.blocks === 1 ? '' : 's'} extra) y ${gb(s.year2.gb)} al final del año 2 (${s.year2.blocks}).`
   : `Incluye ${gb(plan.storageIncludedGb)}.`;

  $('out-client').textContent = input.client ? 'Para ' + input.client : 'Cliente sin indicar';
  $('out-plan').textContent = plan.name + (q.full ? ' completo' : '');
  $('out-summary').textContent = plan.summary + (q.full ? fullText(catalog, plan) : '');
  $('out-origin').textContent = q.discount ? 'Descuento comercial ' + q.discount + ' % (no se imprime)' : '';
  $('out-origin').hidden = !q.discount;

  $('out-kpis').innerHTML = [
   ['main', annual ? 'Cuota anual' : 'Cuota mensual', money(annual ? q.subscription.annual : q.subscription.monthly + q.customMonthly), annual ? 'Equivale a ' + money(q.subscription.monthlyEquivalent) + '/mes + IVA' : '+ IVA'],
   ['', 'Total primer año', money(q.firstYear.net), money(q.firstYear.total) + ' con IVA'],
   ['', 'Renovación anual', money(q.renewal.net), money(q.renewal.total) + ' con IVA'],
  ].map(([cls, label, value, note]) => `<div class="kpi ${cls}"><small>${esc(label)}</small><strong>${esc(value)}</strong><span>${esc(note)}</span></div>`).join('');

  const rows = [];
  for (const line of q.fees) rows.push([line.concept + ' /mes', money(line.monthly)]);
  if (input.showInternal && q.discount) {
   const list = annual ? q.list.annual : q.list.monthly;
   rows.push([`Total de tarifa ${annual ? '/año (pago anual, −' + catalog.annualDiscount + ' %)' : '/mes'}`, money(list)]);
   rows.push([`Descuento comercial ${q.discount} %`, '−' + money(list - (annual ? q.subscription.annual : q.subscription.monthly))]);
  }
  rows.push([annual ? `Total cuotas con pago anual (−${catalog.annualDiscount} %) /año` : 'Total cuotas /mes', money(annual ? q.subscription.annual : q.subscription.monthly)]);
  for (const line of q.recurring) rows.push([line.concept + ' /mes', money(line.monthly)]);
  for (const line of q.oneOff) rows.push([line.concept + ' (pago único)', money(line.amount)]);
  $('out-lines').innerHTML = rows.map(([c, v]) => `<tr><td>${esc(c)}</td><td class="n">${esc(v)}</td></tr>`).join('');

  const totals = [];
  if (q.oneOffTotal) totals.push(['Pagos únicos', money(q.oneOffTotal)]);
  totals.push(['Primer pago (sin IVA)', money(q.firstPayment.net)]);
  totals.push([`IVA (${catalog.vatRate} %)`, money(q.firstPayment.vat)]);
  totals.push(['Primer pago con IVA', money(q.firstPayment.total)]);
  totals.push(['Total primer año (sin IVA)', money(q.firstYear.net)]);
  totals.push(['Renovación anual (sin IVA)', money(q.renewal.net)]);
  if (!annual && q.annualSaving > 0) totals.push([`Con pago anual ahorraría`, money(q.annualSaving) + '/año + IVA']);
  $('out-totals').innerHTML = totals.map(([c, v]) => `<tr${c === 'Primer pago con IVA' ? ' class="total"' : ''}><td>${esc(c)}</td><td class="n">${esc(v)}</td></tr>`).join('');

  // Solo para el comercial: cuánto subiría la renovación si el almacenamiento crece como se estima.
  $('out-growth').hidden = !q.growthBlocks;
  $('out-growth').textContent = q.growthBlocks
   ? `Uso interno: con el almacenamiento estimado del año 2 harían falta ${q.growthBlocks} bloque${q.growthBlocks === 1 ? '' : 's'} más; la renovación quedaría en ${money(q.renewalWithGrowth)} + IVA.`
   : '';

  $('out-notes-wrap').hidden = !input.notes;
  $('out-notes').textContent = input.notes;

  const conditions = [
   plan.vehicles ? `Hasta ${plan.vehicles} vehículos. App del chófer y eCMR incluidos.` : 'Vehículos y chóferes ilimitados: no se cobra por camión ni por chófer. App del chófer y eCMR incluidos.',
   plan.includedUsers ? `Incluye ${plan.includedUsers} usuarios de oficina${plan.extraUsers ? `; cada usuario extra, ${money(catalog.extras.user.monthly)}/mes` : ''}. Los chóferes no cuentan como usuarios.` : 'Usuarios de oficina ilimitados.',
   `Incluye ${gb(plan.storageIncludedGb)} de almacenamiento documental.${plan.id === 'autonomo' ? '' : ` Ampliación: ${money(catalog.extras.storage.monthly)}/mes por cada ${catalog.extras.storage.gb} GB.`} Avisamos al llegar al 90 % del espacio y se puede seguir hasta el 105 % mientras se amplía.`,
   plan.decaIncluded && !q.modules.some((m) => m.id === 'deca') ? `Incluye ${plan.decaIncluded} DeCA al mes. Si se superan, se puede seguir emitiendo y se propone el DeCA ilimitado (${money(catalog.modules.find((m) => m.id === 'deca').monthly)}/mes).` : '',
   'Precios sin IVA salvo donde se indica. IVA aplicable: ' + catalog.vatRate + ' %.',
   annual ? `Pago anual: un único pago al inicio de cada periodo, con un ${catalog.annualDiscount} % de descuento sobre las cuotas.` : `Pago mensual. Con pago anual, las cuotas tienen un ${catalog.annualDiscount} % de descuento.`,
   plan.setup ? `La implantación incluye configuración, alta de clientes, vehículos, chóferes y tarifas desde plantilla y formación online. La formación presencial incluye hasta ${catalog.training.includedDays} jornadas de hasta 8 horas, con el desplazamiento incluido en la península; a partir de la cuarta, ${money(catalog.training.extraDay)} por jornada. Las visitas posteriores, una vez hecha la formación, se presupuestan aparte. La migración de históricos de otro programa se presupuesta aparte.` : 'Sin implantación ni permanencia: alta online.',
   plan.setup ? 'Si se bonifica la implantación, la contratación tiene una permanencia de 12 meses.' : '',
   q.modules.some((m) => m.id === 'ia_ilimitada') ? 'La IA sin límite cubre el uso normal de la empresa según las condiciones de uso razonable de TransGest.' : '',
   plan.full && !q.full ? `Con todos los módulos del plan, la cuota nunca pasa de ${money(plan.full)}/mes (plan completo).` : '',
   q.full ? 'El plan completo incluye todos los módulos del plan; los usuarios extra y el almacenamiento extra se facturan aparte.' : '',
   'Las integraciones específicas y los desarrollos a medida se presupuestan aparte.',
   'Los precios se revisan cada año según el IPC.',
   'Propuesta válida durante ' + catalog.validityDays + ' días desde su fecha.',
  ].filter(Boolean);
  $('out-conditions').innerHTML = conditions.map((c) => `<li>${esc(c)}</li>`).join('');
  // Si la propuesta no cumple los límites del plan, no se puede sacar el PDF ni guardar en HubSpot.
  const problems = quoteProblems(catalog, input);
  $('problems').hidden = !problems.length;
  $('problems').innerHTML = problems.map((p) => `<li>${esc(p)}</li>`).join('');
  $('print').disabled = problems.length > 0;
  $('hubspot').disabled = problems.length > 0;
  if (problems.length) document.getElementById('deck').innerHTML = '<section class="d-s"><div class="d-eyebrow">Propuesta incorrecta</div><h2>Corrige la propuesta antes de imprimirla</h2><ul class="d-ul">' + problems.map((p) => `<li>${esc(p)}</li>`).join('') + '</ul></section>';
  else renderDeck(document, {q, input, plan, rows, totals, conditions, catalog});
  return {q, input, plan, rows, totals, problems};
 };

 form.addEventListener('input', render);
 form.addEventListener('change', render);
 form.addEventListener('submit', (event) => event.preventDefault());
 $('add-line').addEventListener('click', () => { addLine(); render(); });
 $('print').addEventListener('click', () => { if (!render().problems.length) window.print(); });
 $('hubspot').addEventListener('click', async () => {
  const {input, problems} = render();
  const status = $('hubspot-status');
  if (problems.length) { status.textContent = 'Corrige la propuesta antes de guardarla.'; return; }
  if (!input.client) { status.textContent = 'Indica el nombre del cliente.'; return; }
  const {notes, showInternal, ...offer} = input;
  status.textContent = 'Guardando en HubSpot…';
  $('hubspot').disabled = true;
  try {
   const response = await window.fetch('/tarificador/hubspot', {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(offer)});
   const data = await response.json().catch(() => ({}));
   if (!response.ok) throw new Error(data.error || 'No se pudo guardar');
   status.innerHTML = data.url ? `Guardado. <a href="${esc(data.url)}" target="_blank" rel="noopener noreferrer">Abrir el negocio en HubSpot</a>` : 'Guardado en HubSpot.';
  } catch (error) { status.textContent = String(error.message || error); }
  finally { $('hubspot').disabled = false; }
 });
 $('copy').addEventListener('click', async () => {
  const {input, plan, rows, totals} = render();
  const text = [`Propuesta ${plan.name}${input.client ? ' para ' + input.client : ''}`, ...rows.map(([c, v]) => `- ${c}: ${v}`), ...totals.map(([c, v]) => `${c}: ${v}`)].join('\n');
  try { await window.navigator.clipboard.writeText(text); $('copied').textContent = 'Copiado'; }
  catch { $('copied').textContent = 'No se pudo copiar'; }
  window.setTimeout(() => { $('copied').textContent = ''; }, 2500);
 });
 render();
}
