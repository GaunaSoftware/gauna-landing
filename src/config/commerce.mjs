// TransGest tariff PDF supplied on 15 October 2026; Planner tariff supplied on 6 October.
// Integer EUR cents, excluding VAT. Annual discount applies to the subscription only.
import {stripeCatalog} from './stripe-catalog.mjs';
// 26/11/2026, decisión del dueño: la web no muestra precios ni permite pagar (Stripe desactivado).
// Para volver a mostrarlos o a cobrar por la web, basta con poner estos interruptores a true.
export const publicPrices = false;
export const onlinePayments = false;
// Precio «desde» que se muestra en las preguntas frecuentes (céntimos, sin IVA).
export const transgestPriceFrom = 9900;
// 03/12/2026: la web enseña las cuatro tarifas con precio «desde» (base) y el del plan completo
// (base con todos sus bloques). Céntimos, sin IVA. Autónomo es un precio fijo y se contrata en la web;
// el resto se concreta en una propuesta tras la demo.
// 04/12/2026: tarifa nueva. La web solo enseña el «desde»; el precio del plan completo no se publica
// (está en el tarificador privado).
export const salesTiers = [
 {id:'autonomo',name:'Autónomo',from:4900,annual:49900,fixed:true},
 {id:'go',name:'Go',from:9900},
 {id:'pro',name:'Pro',from:17900},
 {id:'intelligence',name:'Pro Intelligence',from:24900,highlight:true},
];
// «Desde 169 €»: sin céntimos cuando el importe es redondo.
export const moneyFrom = cents => money(cents).replace(/,00(?=\u00a0€)/,'');
export const commercePlans = [
 // Autónomo (26/11/2026): único plan con precio público y alta con pago en la web (selfService).
 {id:'autonomo',name:'Autónomo',monthly:4900,annual:49900,integration:0,selfService:true},
 {id:'go',name:'Go',monthly:25900,annual:264180,integration:0},
 {id:'pro',name:'Pro',monthly:53900,annual:549780,integration:0},
 {id:'intelligence',name:'Pro Intelligence',monthly:95900,annual:978180,integration:0},
 {id:'planner',name:'Planner',monthly:65900,annual:672180,integration:0},
];
// Formato español con punto de miles también en cuatro cifras (2.641,80 €): Intl no lo pone por debajo de 10.000.
export const money = cents => {const [int,dec]=(Math.abs(cents)/100).toFixed(2).split('.');return `${cents<0?'-':''}${int.replace(/\B(?=(\d{3})+(?!\d))/g,'.')},${dec}\u00a0€`;};
export const commercePlan = id => commercePlans.find(plan=>plan.id===id);
export const priceVariable = (id,cycle) => `STRIPE_PRICE_${id.toUpperCase()}_${cycle.toUpperCase()}`;
export const stripePrice = (env,id,cycle) => env[priceVariable(id,cycle)] || stripeCatalog.prices[id]?.[cycle];
// Preview for Spain's general VAT regime; Stripe calculates the final tax from billing details.
export const vatBreakdown = net => {const vat=Math.round(net*21/100);return {net,vat,total:net+vat};};
// Se puede pagar en la web si el cobro general está encendido o si el plan es de alta por la web (Autónomo).
export const onlineFor = plan => onlinePayments || Boolean(plan?.selfService);
// `online` solo existe para probar el cobro; en la web vale siempre onlineFor(plan).
export function paymentReady(env,plan,{online=onlineFor(plan)}={}){
 const mode=env.STRIPE_SECRET_KEY?.match(/^(?:sk|rk)_(live|test)_/)?.[1];
 return online && env.STRIPE_PAYMENTS_ENABLED==='true' && Boolean(mode) && env.PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith(`pk_${mode}_`) && /^whsec_/.test(env.STRIPE_WEBHOOK_SECRET||'') && Boolean(env.RESEND_API_KEY) && ['monthly','annual'].every(cycle=>/^price_/.test(stripePrice(env,plan.id,cycle)||''));
}
