// Taller gratuito de IA para transporte (Alicante, 30/01/2027): datos del evento, validación y recuento.
// El recuento sale de HubSpot: cada inscripción deja una línea fija en el campo «message» del contacto.
// Si la misma persona se apunta dos veces (mismo email), cuenta solo la última.
export const TALLER = {
 title: 'Menos papeleo, más viajes',
 dateLong: 'sábado 30 de enero de 2027',
 schedule: 'de 10:00 a 11:30, con café y preguntas hasta las 12:00',
 // Cuando la sala esté cerrada, escribir aquí nombre y dirección: cambia la página y el correo de confirmación.
 place: '',
 token: 'TALLERIA2027',
 giftsExtra: 8,
 maxPeople: 10,
};
export const placeText = () => TALLER.place || 'Alicante, lugar por confirmar. Te avisaremos por correo.';

const clean = (value, max) => (typeof value === 'string' ? value.trim().replace(/[\r\n]+/g, ' ').slice(0, max) : '');

/** @returns {{signup?: object, error?: string}} */
export function parseSignup(data) {
 const signup = {
  company: clean(data.company, 120), name: clean(data.name, 120), phone: clean(data.phone, 40),
  email: clean(data.email, 160).toLowerCase(), mode: data.mode === 'online' ? 'online' : 'presencial',
  people: Number(data.people), news: data.news === true,
 };
 const missing = [['company', 'empresa'], ['name', 'nombre'], ['phone', 'teléfono'], ['email', 'email']].filter(([key]) => !signup[key]).map(([, label]) => label);
 if (missing.length) return {error: `Completa los campos obligatorios: ${missing.join(', ')}.`};
 if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signup.email)) return {error: 'Email no válido.'};
 if (signup.phone.replace(/\D/g, '').length < 9) return {error: 'Teléfono no válido.'};
 if (!Number.isInteger(signup.people) || signup.people < 1 || signup.people > TALLER.maxPeople) return {error: `Indica cuántas personas venís, de 1 a ${TALLER.maxPeople}.`};
 return {signup};
}

export const signupMark = (signup) => `${TALLER.token} asistentes=${signup.people} modo=${signup.mode} informacion=${signup.news ? 'si' : 'no'}`;

/** Suma las inscripciones guardadas. Los regalos son para quien va en persona, más los de reserva. */
export function totals(marks) {
 const sum = {companies: 0, inPerson: 0, online: 0, gifts: 0};
 for (const mark of marks) {
  const found = String(mark ?? '').match(/TALLERIA2027 asistentes=(\d+) modo=(presencial|online)/);
  if (!found) continue;
  sum.companies += 1;
  sum[found[2] === 'online' ? 'online' : 'inPerson'] += Number(found[1]);
 }
 sum.gifts = sum.inPerson + TALLER.giftsExtra;
 return sum;
}

/** Guarda la inscripción en HubSpot y devuelve el recuento con ella incluida. */
export async function saveSignup({fetch: fetchImpl, token, signup}) {
 const call = async (method, path, body) => {
  const response = await fetchImpl(`https://api.hubapi.com${path}`, {
   method, headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'}, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`HubSpot respondió ${response.status}`);
  return response.json();
 };
 const search = (filter, properties, limit, after) => call('POST', '/crm/v3/objects/contacts/search', {filterGroups: [{filters: [filter]}], properties, limit, ...(after && {after})});
 const found = await search({propertyName: 'email', operator: 'EQ', value: signup.email}, ['email'], 1);
 const [firstname, ...rest] = signup.name.split(/\s+/);
 const properties = {email: signup.email, company: signup.company, phone: signup.phone, firstname, ...(rest.length && {lastname: rest.join(' ')}), message: signupMark(signup)};
 let id = found.results?.[0]?.id;
 if (id) await call('PATCH', `/crm/v3/objects/contacts/${id}`, {properties});
 else id = (await call('POST', '/crm/v3/objects/contacts', {properties: {...properties, lifecyclestage: 'lead'}})).id;

 // El buscador de HubSpot tarda unos segundos en ver lo recién guardado: esta inscripción se suma aparte.
 const marks = [signupMark(signup)];
 let after;
 do {
  const page = await search({propertyName: 'message', operator: 'CONTAINS_TOKEN', value: TALLER.token}, ['message'], 100, after);
  for (const contact of page.results ?? []) if (String(contact.id) !== String(id)) marks.push(contact.properties?.message);
  after = page.paging?.next?.after;
 } while (after);
 return totals(marks);
}
