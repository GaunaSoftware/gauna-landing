// Tarifa interna para el tarificador privado (/tarificador/). Céntimos de euro, sin IVA.
// Solo se importa en el servidor: no debe usarse desde un <script> del navegador ni desde páginas públicas.
// 03/12/2026: cada plan tiene una base («desde»), bloques que se suman y un plan completo (base con todos
// sus bloques) más barato que sumarlos sueltos. Pago anual: 15 % de descuento solo en la suscripción
// (Autónomo: 499 € al año fijo). Los bloques corresponden a módulos de TransGest; su reparto está
// pendiente de confirmar antes de activarlos en la app. Todos los bloques cuestan 25 €/mes.
// Almacenamiento documental incluido por plan (03/12/2026): Autónomo 5 GB, Go 25 GB, Pro 100 GB, Pro Intelligence 200 GB.
export const tarificadorCatalog = {
 vatRate: 21,
 annualDiscount: 15,
 validityDays: 30,
 plans: [
  {id:'autonomo',storageIncludedGb:5,name:'TransGest Autónomo',base:4900,annualFixed:49900,full:null,blocks:[],integration:0,storage:false,
   summary:'Hasta 3 vehículos y 2 usuarios. Pedidos, viajes, app del chófer, eCMR, facturación con VeriFactu y portal de cliente.',
   fullSummary:''},
  {id:'go',storageIncludedGb:25,includedUsers:3,name:'TransGest Go',base:9900,full:16900,integration:150000,storage:true,
   summary:'Vehículos ilimitados y 3 usuarios de oficina, ampliables. Pedidos, tráfico y planificador, app del chófer, DeCA y eCMR, facturación con VeriFactu, hojas de ruta y gastos por camión.',
   fullSummary:'Incluye además portal de cliente, colaboradores y subcontratas, y comercial y tarifas.',
   blocks:[
    {id:'portal',label:'Portal de cliente',monthly:2500},
    {id:'colaboradores',label:'Colaboradores y subcontratas',monthly:2500},
    {id:'comercial',label:'Comercial y tarifas',monthly:2500},
   ]},
  {id:'pro',storageIncludedGb:100,name:'TransGest Pro',base:27900,full:34900,integration:150000,storage:true,
   summary:'Usuarios y vehículos ilimitados. Todo Go completo más control de incidencias, KPIs, informes y rentabilidad, facturación avanzada y tesorería.',
   fullSummary:'Incluye además taller y mantenimiento, almacén y grupajes, nóminas y personal, y contabilidad.',
   blocks:[
    {id:'taller',label:'Taller y mantenimiento',monthly:2500},
    {id:'almacen',label:'Almacén y grupajes',monthly:2500},
    {id:'nominas',label:'Nóminas y personal',monthly:2500},
    {id:'contabilidad',label:'Contabilidad',monthly:2500},
   ]},
  {id:'intelligence',storageIncludedGb:200,name:'TransGest Pro Intelligence',base:37900,full:47900,integration:150000,integrationInFull:true,storage:true,
   summary:'Usuarios y vehículos ilimitados. Todo Pro completo, con todos sus bloques, más asistente de inteligencia artificial.',
   fullSummary:'Incluye además IA sin límite para el uso normal de la empresa (condiciones de uso razonable), automatización de pedidos y documentos e integración estándar.',
   blocks:[]},
 ],
 extras: {
  // 03/12/2026: solo Go limita usuarios de oficina (3 incluidos). Los chóferes no cuentan.
  user:{label:'Usuario de oficina extra',monthly:1000},
  storage:{label:'Ampliación documental de 100 GB',monthly:3900},
 },
};
