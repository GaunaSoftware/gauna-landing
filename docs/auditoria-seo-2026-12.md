# Auditoría SEO y GEO de gauna.es (06/12/2026)

Herramientas: **claude-seo 2.7.1** (rastreo de todo el sitio y comprobaciones por página) y **GEO Optimizer 4.31** (preparación para buscadores con IA), sobre la build de `main` servida en local. Las páginas que se generan en el servidor (contacto, DeCA 2026, software DeCA y solicitar demo) se revisaron con el servidor de desarrollo.

Límites: sin datos de Search Console, Analytics ni velocidad real (CrUX), y sin rastrear gauna.es desde fuera. Las cifras de velocidad y posiciones no se midieron.

## Resultado general

- 35 páginas en el sitemap, todas con título, descripción, una sola H1, canónica propia y datos estructurados válidos. Sin títulos ni descripciones duplicados, sin enlaces rotos reales y sin imágenes sin texto alternativo.
- Puntuación GEO de la home: **78/100 → 84/100** tras los cambios.

## Hallazgos y qué se ha hecho

| # | Hallazgo | Gravedad | Estado |
|---|---|---|---|
| 1 | 16 descripciones de más de 160 caracteres (se cortan en Google) | Media | **Corregido** (todas ≤ 160) |
| 2 | 11 títulos de más de 60 caracteres | Media | **Corregido** en 9; se mantienen 2 elegidos a propósito (e-CMR y «Qué es el DeCA», protegidos por pruebas) y el de DeCA 2026 |
| 3 | No había `llms.txt` para buscadores con IA | Media | **Añadido** `/llms.txt` con producto, tarifas, guías y herramientas |
| 4 | El blog no tenía RSS | Baja | **Añadido** `/rss.xml` y enlazado en todas las páginas |
| 5 | 4 artículos sin fecha en el sitemap | Baja | **Corregido**: cada artículo toma su fecha editorial (nunca la de la build) |
| 6 | Artículos con un solo enlace interno (huérfanos en la práctica) | Media | **Corregido**: bloque «Sigue leyendo» con los 3 artículos más cercanos |
| 7 | El índice del blog no tenía datos estructurados propios | Baja | **Añadido** `Blog` con la lista de artículos |
| 8 | /herramientas/ con poco texto (144 palabras) | Baja | **Ampliado** con «Cómo usar estas calculadoras» |
| 9 | Primera imagen de /planner/ con carga diferida | Baja | **Corregido** |
| 10 | La organización no enlaza perfiles externos (`sameAs` vacío) | Media | **Pendiente**: hacen falta las direcciones reales (LinkedIn, Google Business, etc.) |
| 11 | /planner/ y páginas legales con poco texto | Baja | Se deja: Planner necesita contenido del producto; lo legal no compite en búsquedas |
| 12 | `ai.txt` y `/ai/*.json` | Informativo | No se hace: no son estándares ni los usan los buscadores |
| 13 | Buscador interno (`SearchAction`) | Informativo | No se hace: la web no tiene buscador y sería un dato falso |

## Pendiente para Manuel

1. Pasar los perfiles oficiales de Gauna (LinkedIn, Google Business, YouTube…) para añadirlos al `sameAs`.
2. Conectar Search Console y GA4 a claude-seo para la siguiente auditoría con datos reales de clics, posiciones y velocidad.
3. Contenido para /planner/ si se quiere posicionar Planner.
