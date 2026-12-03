// Tarifa interna para el tarificador privado (/tarificador/). Céntimos de euro, sin IVA.
// Solo se importa en el servidor: no debe usarse desde un <script> del navegador ni desde páginas públicas.
// Fuentes: catálogo comercial de TransGest (directa y canal, 24/09/2026), tarifa de octubre de 2026
// y plan Autónomo (26/11/2026). Pago anual: 15 % de descuento solo en la suscripción.
export const tarificadorCatalog = {
 vatRate: 21,
 annualDiscount: 15,
 validityDays: 30,
 plans: [
  {id:'autonomo',name:'TransGest Autónomo',prices:{directa:{monthly:4900,annual:49900},canal:{monthly:4900,annual:49900}},integration:0,integrationIncluded:false,aiQueries:0,extras:false,summary:'Hasta 3 vehículos y 2 usuarios. Pedidos, viajes, app del chófer, eCMR, facturación con VeriFactu y portal de cliente.'},
  {id:'go',name:'TransGest Go',prices:{directa:{monthly:16900,annual:172380},canal:{monthly:25900,annual:264180}},integration:150000,integrationIncluded:false,aiQueries:0,extras:true,summary:'Usuarios y vehículos ilimitados. Operativa esencial, app del chófer básica, documentación, facturación, importación y portal de cliente.'},
  {id:'pro',name:'TransGest Pro',prices:{directa:{monthly:34900,annual:355980},canal:{monthly:53900,annual:549780}},integration:150000,integrationIncluded:false,aiQueries:0,extras:true,summary:'Usuarios y vehículos ilimitados. Todo Go más control integral, facturación avanzada, KPIs, rentabilidad e informes.'},
  {id:'intelligence',name:'TransGest Pro Intelligence',prices:{directa:{monthly:47900,annual:488580},canal:{monthly:95900,annual:978180}},integration:0,integrationIncluded:true,aiQueries:1000,extras:true,summary:'Usuarios y vehículos ilimitados. Todo Pro más automatización e inteligencia artificial, con 1.000 consultas de IA al mes. Integración estándar incluida.'},
 ],
 extras: {
  ai:{label:'Bloque de 500 consultas de IA',monthly:4900},
  storage:{label:'Ampliación documental de 100 GB',monthly:3900},
 },
};
