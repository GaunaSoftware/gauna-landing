import { normalizePath } from '../config/public-site.mjs';
import { pageGroup } from './navigation-intent.mjs';

// Analítica sin cookies (Vercel Web Analytics), activada el 06/12/2026.
// - Sin cookies ni almacenamiento en el navegador: la AEPD no exige consentimiento para
//   medición agregada y anónima de este tipo (ver /politica-cookies/).
// - Nunca se envían emails, teléfonos, textos de formularios ni parámetros de la URL,
//   salvo los utm_* de campañas.
// - «cta_click» es un clic hacia demo, precios, WhatsApp, etc. No es un contacto recibido.
// - «demo_request» y «contact_request» solo se registran cuando el servidor confirma el envío
//   (se muestra el aviso de «recibido»).
// - Los eventos propios necesitan el plan Pro de Vercel (máximo 2 propiedades por evento).
//   En el plan Hobby solo se cuentan las visitas.

const KEPT_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

export function cleanUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { return raw; }
  const kept = new URLSearchParams();
  for (const key of KEPT_PARAMS) {
    const value = url.searchParams.get(key);
    if (value) kept.set(key, value.slice(0, 100));
  }
  const query = kept.toString();
  return `${url.origin}${url.pathname}${query ? `?${query}` : ''}`;
}

export function beforeSend(event) {
  return { ...event, url: cleanUrl(event.url) };
}

// Formularios cuyo envío confirmado cuenta como conversión. El elemento indicado
// solo se hace visible cuando /api/contact responde success: true.
export const CONVERSIONS = [
  { selector: '#demo-form-success', event: 'demo_request', form: 'demo_page', origin: 'referrer' },
  { selector: '#home-demo-form [data-done]', event: 'demo_request', form: 'home', origin: 'page' },
  { selector: '#contact-form-success', event: 'contact_request', form: 'contact_page', origin: 'page' },
];

const isVisible = (el) => !el.hidden && !el.classList.contains('hidden');

// Grupo de la página que trajo la conversión: para /solicitar-demo/ es la página interna
// anterior (campo oculto sourcePage); en el resto, la propia página.
export function conversionOrigin(conversion, win, doc) {
  if (conversion.origin === 'referrer') {
    const source = doc.querySelector('#demo-form input[name="sourcePage"]')?.value;
    return source ? pageGroup(normalizePath(source)) : 'direct';
  }
  return pageGroup(win.location.pathname);
}

export function watchConversions(win, doc, send) {
  const observers = [];
  for (const conversion of CONVERSIONS) {
    const el = doc.querySelector(conversion.selector);
    if (!el) continue;
    let sent = false;
    const check = () => {
      if (sent || !isVisible(el)) return;
      sent = true;
      send(conversion.event, { form: conversion.form, page_group: conversionOrigin(conversion, win, doc) });
    };
    const observer = new win.MutationObserver(check);
    observer.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'] });
    observers.push(observer);
  }
  return () => observers.forEach((observer) => observer.disconnect());
}

// Conecta el puente de intenciones (navigation-intent.mjs) con la analítica.
export function connectIntentBridge(win, send) {
  const onIntent = (event) => {
    const { action, page_group, placement, plan } = event.detail || {};
    if (!action) return;
    // El plan Pro de Vercel admite 2 propiedades por evento: qué y dónde.
    send('cta_click', { action: plan ? `${action}:${plan}` : action, where: `${page_group}-${placement}` });
  };
  win.addEventListener('gauna:navigation-intent', onIntent);
  // Medición sin cookies: se habilita el puente sin banner de consentimiento.
  win.dispatchEvent(new win.CustomEvent('gauna:analytics-consent', { detail: { analytics: true } }));
  return () => win.removeEventListener('gauna:navigation-intent', onIntent);
}
