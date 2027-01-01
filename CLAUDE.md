# Instrucciones para agentes: gauna.es

Web pública de Gauna (Astro, en Vercel). Fusionar en `main` publica la web al momento.

## Antes de tocar nada
- Aspecto: **docs/guia-estilo-web.md** es obligatoria. Lee sobre todo «Lo que no se usa». `docs/design-md/` es solo inspiración.
- Textos de Google (título, descripción, H1, texto, enlaces): mira si esa página cambió hace menos de 2 semanas (`git log -- <archivo>`). Si es así, no los toques salvo que la dueña lo pida.
- Medición y formularios: docs/analitica-y-conversiones.md. Pagos: docs/stripe-payments.md.

## Reglas
- Nada se publica sin el «sí» de la dueña a ese cambio, visto antes en ordenador (1440 px) y móvil (390 px). Un tema por PR.
- Solo se promete lo que TransGest o Planner ya hacen en producción. Precios y funciones, los que ya figuran en la web. Sin plazos tipo «en 1 minuto» ni validez legal sin comprobar.
- Ni testimonios, ni logos, ni cifras de clientes inventados. Los reales, con permiso.
- Pantallas del programa: siempre con empresa inventada y la etiqueta a la vista.
- Español llano; 1.210,00 €, DD/MM/AAAA. Colores solo con las variables de `src/styles/redesign.css` y la paleta de Tailwind.
- Nunca claves ni datos personales en código, commits ni PR.

## Comprobar
`npm run build` y `node --test tests/*.test.mjs`, sin fallos nuevos. Después, capturas a 1440 y 390 px sin desplazamiento horizontal. Di qué pasaste.
