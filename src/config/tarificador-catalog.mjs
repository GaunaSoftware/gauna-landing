// Tarifa interna para el tarificador privado (/tarificador/). Céntimos de euro, sin IVA.
// Solo se importa en el servidor: no debe usarse desde un <script> del navegador ni desde páginas públicas.
// 04/12/2026: tarifa en revisión, comparada con el presupuesto de Kaleidotrans. Todavía NO es la de la web.
// Vehículos y chóferes ilimitados (salvo Autónomo). Lo que crece con la empresa es el almacenamiento.
// Cada plan tiene una cuota base con la app del chófer y el eCMR incluidos (chóferes ilimitados),
// módulos de pago (el DeCA es uno), usuarios de oficina extra y almacenamiento extra. Pago anual: −10 % sobre las cuotas de software.
export const tarificadorCatalog = {
 vatRate: 21,
 annualDiscount: 10,
 validityDays: 30,
 // Estimación orientativa de documentos: unos 0,8 GB por vehículo y año (fotos de albaranes, eCMR, DeCA y facturas).
 gbPerVehicleYear: 0.8,
 // Implantación por plan: Go 750 €, Pro y Pro Intelligence 1.500 €. La formación presencial va aparte (500 € la jornada)
 // y la propuesta la lleva incluida por defecto, como hace Kaleido en su presupuesto: Go 1.250 € y Pro 2.000 € en total.
 setup: {go: 75000, pro: 150000, intelligence: 150000},
 defaultTrainingDays: 1,
 // Formación presencial: 500 € cubren hasta 3 jornadas; a partir de la cuarta, 120 € por jornada.
 // Las visitas posteriores, una vez hecha la formación, se presupuestan aparte.
 training: {label: 'Formación presencial', amount: 50000, includedDays: 3, extraDay: 12000},
 integration: {label: 'Integración estándar (pago único)', amount: 150000},
 extras: {
  user: {label: 'Usuario de oficina extra', monthly: 1000},
  storage: {label: 'Almacenamiento extra de 100 GB', monthly: 4900, gb: 100},
 },
 modules: [
  // 05/12/2026: el portal de cliente va en la base de todos los planes; ADR y EDI van incluidos en Go, Pro y
  // Pro Intelligence. Tacógrafo, módulo aparte. Grupajes avanzados y portal del colaborador: módulos de Go
  // (incluidos en Pro y Pro Intelligence). 19/12/2026, como el programa (companyModules.json): avisos por WhatsApp
  // no se venden sueltos, van con la IA (IA básica o Pro Intelligence); almacén y palets se contrata desde Go.
  {id: 'deca', label: 'DeCA ilimitados', monthly: 4900, plans: ['go', 'pro', 'intelligence']},
  {id: 'tacografo', label: 'Tacógrafo (descarga y análisis)', monthly: 4900, plans: ['go', 'pro', 'intelligence']},
  {id: 'ia_basica', label: 'IA básica (preguntas a Trania, lectura de albaranes y avisos por WhatsApp; 300 operaciones al mes)', monthly: 2900, plans: ['go', 'pro'], autonomoMonthly: 1900},
  {id: 'ia_ilimitada', label: 'IA sin límite para el uso normal de la empresa', monthly: 7900, plans: ['intelligence']},
  {id: 'colaboradores', label: 'Portal del colaborador', monthly: 2900, plans: ['go']},
  {id: 'comercial', label: 'Comercial y tarifas', monthly: 2900, plans: ['go']},
  {id: 'grupajes', label: 'Grupajes avanzados', monthly: 2900, plans: ['go']},
  {id: 'taller', label: 'Taller y mantenimiento', monthly: 3900, plans: ['pro', 'intelligence']},
  {id: 'almacen', label: 'Almacén y palets', monthly: 3900, plans: ['go', 'pro', 'intelligence']},
  {id: 'contabilidad', label: 'Contabilidad', monthly: 3900, plans: ['pro', 'intelligence']},
  {id: 'nominas', label: 'Nóminas y personal', monthly: 4900, plans: ['pro', 'intelligence']},
  // Fichajes (25/12/2026): módulo extra desde Go; Autónomo no lo tiene.
  {id: 'fichajes', label: 'Fichajes (control horario de la oficina, también en tablet con nombre y PIN)', monthly: 2900, plans: ['go', 'pro', 'intelligence']},
  {id: 'rutas', label: 'Optimización de rutas', monthly: 5900, plans: ['pro', 'intelligence'], soon: true},
 ],
 plans: [
  {id: 'autonomo', name: 'TransGest Autónomo', base: 4900, annualFixed: 49900, vehicles: 3, includedUsers: 3, extraUsers: false,
   storageIncludedGb: 5, decaIncluded: 60, pack: null, setup: false,
   summary: 'Hasta 3 vehículos y 3 usuarios. Pedidos, viajes, app del chófer y eCMR, DeCA (hasta 60 al mes), facturación con VeriFactu sin límite de facturas, portal de cliente y ADR. IA básica opcional (19 € al mes).'},
  {id: 'go', name: 'TransGest Go', base: 9900, includedUsers: 5, extraUsers: true, storageIncludedGb: 25, decaIncluded: 100, pack: null, full: 22900, setup: true,
   summary: 'Vehículos y chóferes ilimitados y 5 usuarios de oficina. App del chófer y eCMR incluidos, y 100 DeCA al mes. Pedidos, tráfico y planificador, portal de cliente, ADR y EDI, facturación con VeriFactu, hojas de ruta, gastos por camión y KPIs básicos.'},
  {id: 'pro', name: 'TransGest Pro', base: 17900, includedUsers: 15, extraUsers: true, storageIncludedGb: 100, decaIncluded: 150, pack: null, full: 39900, setup: true,
   summary: 'Vehículos y chóferes ilimitados y 15 usuarios de oficina. App del chófer y eCMR incluidos, y 150 DeCA al mes. Todo Go más portal del colaborador, comercial y tarifas, grupajes avanzados, incidencias, KPIs y rentabilidad, facturación avanzada y tesorería. Soporte prioritario.'},
  {id: 'intelligence', name: 'TransGest Pro Intelligence', base: 24900, includedUsers: null, extraUsers: false, storageIncludedGb: 250, decaIncluded: 200, pack: null, full: 49900, setup: true,
   summary: 'Vehículos, chóferes y usuarios ilimitados. App del chófer y eCMR incluidos, y 200 DeCA al mes. Todo Pro más inteligencia artificial (1.000 operaciones al mes), avisos por WhatsApp y automatización de pedidos y documentos. Soporte prioritario y revisión trimestral.'},
 ],
};
