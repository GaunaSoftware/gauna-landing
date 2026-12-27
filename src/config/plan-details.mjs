// Qué incluye cada plan de TransGest, tal como se enseña en la web (tarjetas de precios).
// Lo usan PricingTiers.astro y el asistente del chat (src/lib/sales-chat.mjs): cambiar aquí cambia los dos.
export const planDetails = {
  autonomo: {
    audience: 'Para autónomos del transporte con hasta 3 vehículos.',
    features: ['Pedidos, viajes y app del chófer', 'Colaboradores y subcontratas', 'eCMR y escáner de albaranes', '60 DeCA al mes incluidos', 'Facturación con VeriFactu', 'Portal de cliente', 'ADR (mercancías peligrosas)', 'Hasta 3 vehículos y 3 usuarios'],
    adds: [],
    note: '5 GB de documentación. Sin permanencia ni puesta en marcha. Alta y pago en la web.',
    cta: { label: 'Contratar Autónomo', href: '/transgest/autonomo/' },
  },
  go: {
    audience: 'Para pequeñas empresas que quieren ordenar su operativa.',
    features: ['Pedidos, tráfico y planificador', 'Colaboradores y subcontratas', 'App del chófer y eCMR, sin pagar por chófer', '100 DeCA al mes incluidos, o ilimitados si los necesitas', 'Facturación con VeriFactu', 'Portal de cliente', 'ADR y EDI con clientes', 'Hojas de ruta y gastos por camión'],
    adds: ['DeCA ilimitados', 'Portal del colaborador', 'Comercial y tarifas', 'Grupajes avanzados', 'Almacén', 'Tacógrafo', 'Fichajes de la oficina', 'IA básica (con avisos por WhatsApp)'],
    note: 'Vehículos y chóferes ilimitados y 5 usuarios de oficina (10 € al mes cada usuario extra).',
    cta: { label: 'Pedir propuesta', href: '/solicitar-demo/?plan=go' },
    storage: 25,
  },
  pro: {
    audience: 'Para empresas que quieren controlar todo el negocio.',
    features: ['Todo Go, con portal del colaborador, comercial y grupajes avanzados', '150 DeCA al mes incluidos, o ilimitados si los necesitas', 'Control de incidencias y excepciones', 'KPIs, informes y rentabilidad', 'Facturación avanzada y tesorería'],
    adds: ['Taller y mantenimiento', 'Almacén', 'Contabilidad', 'Nóminas y personal', 'Tacógrafo', 'Fichajes de la oficina', 'IA básica (con avisos por WhatsApp)', 'DeCA ilimitados'],
    note: 'Vehículos y chóferes ilimitados y 15 usuarios de oficina (10 € al mes cada usuario extra).',
    cta: { label: 'Pedir propuesta', href: '/solicitar-demo/?plan=pro' },
    storage: 100,
  },
  intelligence: {
    audience: 'Para ganar tiempo con automatización e inteligencia artificial.',
    features: ['Todo Pro', '200 DeCA al mes incluidos, o ilimitados si los necesitas', 'Inteligencia artificial: 1.000 operaciones al mes', 'Avisos por WhatsApp incluidos', 'Pedidos y documentos automatizados', 'Revisión trimestral con tu empresa'],
    adds: ['IA sin límite para el uso normal de tu empresa', 'Taller, almacén, contabilidad y nóminas', 'Tacógrafo', 'Fichajes de la oficina', 'DeCA ilimitados'],
    note: 'Vehículos, chóferes y usuarios ilimitados.',
    cta: { label: 'Pedir propuesta', href: '/solicitar-demo/?plan=intelligence' },
    storage: 250,
  },
};

// Nota bajo las tarjetas de precios.
export const tiersFootnote = 'Precios sin IVA. El «desde» es la cuota de partida: añades solo los módulos que uses y, aunque los añadas todos, el precio tiene un tope por plan que te concretamos en la propuesta. La app del chófer va incluida en todos los planes, sin pagar por chófer. Cada plan incluye DeCA al mes; si emites más, puedes contratar DeCA ilimitados. No se cobra por vehículo, salvo en Autónomo. Con pago anual, la suscripción tiene un 10 % de descuento. Si necesitas más espacio, se amplía por bloques de 100 GB. El uso de la IA sin límite se rige por unas condiciones de uso razonable.';
