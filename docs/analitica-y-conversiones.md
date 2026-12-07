# Analítica y conversiones (06/12/2026)

## Qué se mide
Vercel Web Analytics, cargado desde `src/layouts/BaseLayout.astro` con `@vercel/analytics`. Sin cookies ni almacenamiento en el navegador. Las URLs se envían sin parámetros, salvo `utm_*`. Código en `src/lib/analytics.mjs`; pruebas en `tests/analytics.test.mjs`.

| Evento | Cuándo | Propiedades |
| --- | --- | --- |
| (visita) | Cada página vista | URL sin parámetros |
| `cta_click` | Clic en un enlace a demo, precios, TransGest, software DeCA, guía DeCA, WhatsApp, teléfono, email o portal de clientes | `action` (`demo`, `plans`, `plans:Pro`, `whatsapp`…), `where` (grupo de página y zona: `deca-content`, `home-header`…) |
| `demo_request` | El servidor confirma una solicitud de demo (aparece el aviso de «recibido») | `form` (`demo_page` o `home`), `page_group` (página que trajo la visita: `home`, `tms`, `deca`, `plans`, `other`, `direct`) |
| `contact_request` | El servidor confirma un mensaje de /contacto/ | `form` (`contact_page`), `page_group` |

## Oposición y cookies (08/12/2026)
- Sin banner: con lo que carga hoy la web no hace falta (guía AEPD de medición de audiencias, enero de 2024). Si se añade Google Analytics, píxeles, vídeos incrustados u otra herramienta no exenta, hay que poner antes un banner con «Rechazar» al mismo nivel que «Aceptar».
- El visitante puede desactivar la medición en `/politica-cookies/#preferencias` (enlace «Configurar cookies» al pie). Se guarda `gauna_medicion=no` en localStorage (`src/lib/measurement-preference.mjs`; `analytics.mjs` sigue sin tocar almacenamiento) y `BaseLayout` no carga la analítica. También se respeta Global Privacy Control.
- Cualquier herramienta nueva se añade a la tabla de `src/pages/politica-cookies.astro`.

`cta_click` es interés, no un contacto. La conversión real es `demo_request`.

Los eventos propios necesitan el plan Pro de Vercel (2 propiedades por evento como máximo). En Hobby solo se cuentan las visitas (50.000 al mes). Fuente: https://vercel.com/docs/analytics/limits-and-pricing

## Pasos del titular en Vercel
1. Proyecto gauna-landing en Vercel → **Analytics** → **Enable** (Web Analytics).
2. Comprobar el plan del equipo. En Hobby no aparecerán los eventos `cta_click` ni `demo_request`.
3. Tras desplegar: Analytics → panel **Events** para ver clics y solicitudes.

## Search Console
- `sc-domain:gauna.es` ya está verificado y conectado a Claude por Windsor.ai (cuenta hola@gauna.es).
- Pendiente: en Search Console → Sitemaps, comprobar que está enviado `https://gauna.es/sitemap-index.xml` y sin errores.
- Pendiente: añadir `transgest.app` como propiedad de dominio (verificación por registro TXT en el DNS) y conectarla en Windsor.ai.
