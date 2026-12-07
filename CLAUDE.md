# Instrucciones para agentes (Claude, Codex u otros)

## Estilo visual: OBLIGATORIO
Antes de crear, rediseñar o cambiar cualquier página o componente visual de gauna.es, lee **docs/guia-estilo-web.md** y síguelo: paleta, tipografía, componentes, estructura de la home y de /transgest/, reglas de SEO y la lista «Antes de entregar».

## Reglas de trabajo
- Los rediseños solo cambian el aspecto: mismo contenido, enlaces y funcionamiento salvo que el dueño lo apruebe.
- No se enseña el programa real: pantallas redibujadas con `MockScreen` y datos de ejemplo.
- Archivos protegidos (no se editan): `src/pages/contacto.astro`, `src/pages/api/contact.ts`, `src/content/blog/que-es-deca-transporte.md`, `src/content/blog/que-es-un-tms-transporte.md`, `public/robots.txt`.
- Una prueba que falla se arregla arreglando la web, no la prueba, salvo cambio de funcionamiento aprobado por el dueño (y se explica en el commit).
- Todo va por rama y PR; a `main` (producción) solo cuando el dueño lo pida expresamente.
