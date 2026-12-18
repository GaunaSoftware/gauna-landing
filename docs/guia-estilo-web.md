# Guía de estilo de gauna.es (rediseño 12/2026)

Lenguaje visual aprobado por Manuel el 06/12/2026 para toda la web pública (PR #37). **Es la referencia para cualquier rediseño futuro**: antes de tocar una página, léela y sigue la lista «Antes de entregar» del final.
El código vive en `src/styles/redesign.css` (cargado en `BaseLayout`, activo en todas las páginas; `redesign={false}` lo desactiva), en la escala `slate` y las fuentes de `tailwind.config` y en los componentes de `global.css`. La home y precios usan además las clases `.rd-*` (contenedor `<div class="storefront … rd">`); el resto de páginas heredan la paleta por las variables de `.storefront`.

## Idea general

- Elegante, limpio y comercial, pero **no tipo presentación**: nada de una diapositiva por pantalla con titular centrado.
- **Cada idea una sola vez en toda la web.** La home vende y deriva; el recorrido por dentro está en `/transgest/`, el detalle de tarifas en `/transgest/precios/` y el DeCA en sus propias páginas.
- Composición variada: portada asimétrica, bloques a dos columnas con titular fijo a un lado, pestañas y rejillas tipo *bento*. Solo los precios van centrados.
- **El programa real no se enseña.** Todas las pantallas son redibujadas en HTML, simplificadas y con datos inventados (componente `MockScreen`), con la etiqueta «Ejemplo». Las capturas `.webp` de `src/config/product-media.mjs` siguen en el repositorio solo porque una prueba las pide; no se usan en ninguna página.
- **Ritmo**: alternar bandas oscuras y claras, y bloques anchos y estrechos. Nunca más de tres bloques blancos seguidos que pesen igual.

## Colores

Los verdes principales son de la marca y no se cambian. Los secundarios pueden ajustarse.

| Variable | Valor | Uso |
|---|---|---|
| `--rd-forest-deep` | `#072e25` | Portada, tarjeta recomendada, cierres y fondos oscuros |
| `--rd-forest` | `#0b4b3c` | Verde principal: enlaces, cifras, tarjeta de IA, foco de pestañas |
| `--rd-teal` | `#0f766e` | Puntos y detalles secundarios |
| `--rd-mint` | `#dcebe3` | Fondos suaves (tarjeta ancha del mapa, demo, chips «Datos demo») |
| `--rd-amber` | `#c8891f` | Acento: etiqueta «Recomendado», botón de Pro Intelligence, foco del teclado |
| `#f1c56f` | dorado claro | Palabra destacada del titular y etiquetas sobre fondo oscuro |
| `--rd-amber-soft` | `#f4e6c9` | Etiquetas «módulo» |
| `--rd-bg` | `#f7f9f8` | Fondo de página: blanco con un toque de verde (sin sepia ni papel cálido) |
| `--rd-surface` | `#ffffff` | Tarjetas y paneles |
| `--rd-sunk` | `#edf2ef` | Bandas alternas (comparativa) |
| `--rd-line` | `#dbe3df` | Bordes y separadores finos |
| `--rd-ink` | `#0f1a16` | Texto principal, botón principal y pie de página |
| `--rd-muted` | `#56625c` | Texto secundario |

Reglas: sin colores sueltos en el código, siempre las variables; el dorado se usa poco y solo para destacar; sobre fondo oscuro el texto va en blanco y los secundarios en `#c4d8ce` / `#8fb3a3`.

## Tipografía

- **Onest** (variable) para titulares y texto. Titulares en peso 500 con interletraje negativo (−0,04 em a −0,05 em).
- **JetBrains Mono** para cifras pequeñas, números de paso, etiquetas superiores (*eyebrow*) y datos de la ventana del programa. Siempre en mayúsculas pequeñas de 11–12 px con +0,04 em.
- Tamaños: H1 hasta 72–80 px; H2 hasta 48 px en la home (58 px en precios); H3 20–24 px; texto 16–17 px; entradilla 17–19 px.
- Cifras con `font-variant-numeric: tabular-nums`. Formato español: `49 €`, `1.210,00 €`, DD/MM/AAAA.
- Titulares con `text-wrap: balance` y párrafos con `text-wrap: pretty`. Mayúscula solo al principio de la frase (no *Title Case*).

## Componentes

- **Botones**: píldora de 48 px de alto. Principal en tinta `--rd-ink` (verde al pasar el ratón); secundario con borde fino; sobre fondo oscuro, blanco o con borde translúcido. Máximo dos botones por bloque.
- **Enlaces**: verde principal, con subrayado que se dibuja al pasar el ratón; flecha `→` (interno) o `↗` (otra página o recurso).
- **Ventana del programa** (`<MockScreen screen="…" />`): barra con tres puntos, ruta en mono («TransGest / Mesa de tráfico») y chip «Ejemplo»; esquinas de 16 px y sombra verde suave. Pantallas disponibles: `pedidos`, `mesa-nueva`, `dashboard`, `finanzas`, `informes`, `deca-demo` (documento), `app-chofer` (móvil), `planner-stock`, `planner-cargas`. `bare` quita la barra. Se generan con `write_mocks.py` en `src/components/mocks/`; escalan con *container queries* (`1.18cqw` y unidades `em`, proporción 16/10).
- **Banda oscura de lado a lado**: `border-image: conic-gradient(var(--rd-forest-deep) 0 0) fill 0//0 100vw;` sobre el bloque, sin tocar la maquetación ni provocar scroll horizontal. Verde oscuro para portadas y escenarios; `--rd-forest` para bandas a mitad de página (Pro Intelligence, «Descubre cómo funciona»).
- **Banda de precios** (`.tg-price-band`): título a la izquierda y las cuatro tarifas con «desde» en una línea pequeña encima de la cifra (en Autónomo, línea vacía) para que las cuatro cifras queden a la misma altura; un solo botón a `/transgest/precios/`.
- **Tarjetas de tarifas** (`PricingTiers`): comparten filas con `grid-template-rows: subgrid` para que nombre, descripción y precio queden alineados aunque un nombre ocupe dos líneas.
- **Tarjetas**: blancas, borde fino `--rd-line`, radio 20 px, sin cajas grises rellenas. Si hay muchas del mismo tipo (capacidades, ventajas), mejor una lista con líneas finas que una rejilla de cajas.
- **Dos columnas sin caja**: título a la izquierda y contenido a la derecha, separado por una línea fina arriba (DeCA y preguntas frecuentes de /transgest/).
- **Chips**: píldoras con borde casi invisible; las de módulo llevan la etiqueta dorada en mono.
- **Listas numeradas**: número en mono o número grande fino (`.rd-big-num`) y filas separadas por líneas, sin cajas.
- **Pestañas**: lista a la izquierda con línea verde bajo la activa y panel con la pantalla a la derecha; en móvil se deslizan en horizontal. Sin JavaScript se ven todos los paneles.
- **Puntos sobre una pantalla**: en escritorio, tarjeta flotante junto al punto; en móvil (≤ 620 px), franja sobre la parte baja de la pantalla. Tocar un punto siempre tiene que enseñar algo.
- **Preguntas frecuentes**: `details` con `+` en mono que gira a `×`.
- **Cabecera**: translúcida con desenfoque; solo «Acceso clientes» y «Demo gratuita» (el teléfono está en el pie y en WhatsApp).
- **Pie**: fondo tinta, títulos de columna en mono.

## Movimiento

- Entrada de la portada una vez al cargar (aparece y sube 18 px).
- Al pasar el ratón: botones suben 1 px, tarjetas 2 px, capturas se amplían un 2 %, el DeCA de la portada se endereza.
- Un único «momento» por página (en la home, las pestañas de problemas).
- Todo se desactiva con «reducir movimiento» (`prefers-reduced-motion`). Nunca `transition: all`.

## Accesibilidad y calidad

- Foco visible con contorno dorado; objetivos táctiles de al menos 44–48 px.
- Imágenes con `width` y `height`; la de portada con `fetchpriority="high"`, el resto `loading="lazy"`.
- Comprobar siempre a **1440 px y 390 px**, sin desplazamiento horizontal, y pasar las pruebas (`node --test tests/*.test.mjs`).
- Revisar con las skills `web-design-guidelines` y `design-taste-frontend` cuando estén disponibles.

## Página de TransGest (/transgest/)

1. **Escenario oscuro** (cabecera + recorrido en el mismo verde): a la izquierda, línea «Software de transporte · by Gauna», logotipo en blanco y H1; a la derecha, frase dorada, texto, dos botones (Ver precios, Solicitar demo), tres datos y letra pequeña.
2. **Recorrido interactivo** (`src/lib/product-tour.mjs`), justo debajo y en el mismo fondo: seis pantallas redibujadas (pedidos, mesa de tráfico, dashboard, finanzas, informes y DeCA), puntos numerados anclados a cada elemento (`data-target` → `data-anchor`), leyenda debajo, pequeñas animaciones y reproducción automática opcional (7 s por pantalla, se para al tocar algo y no arranca con «reducir movimiento»). Teclado: flechas, Inicio, Fin y Escape.
3. Capacidades como lista con líneas finas; cada una lleva a su pantalla del recorrido. El flujo «Pedido → Tráfico → … → Rentabilidad» en texto, sin cajas.
4. Pro Intelligence como banda verde de lado a lado, con la bandeja IA dibujada y marcada como ejemplo ilustrativo.
5. Cómo empezamos, banda compacta de precios, DeCA en dos columnas (enlace a /software-deca/) y preguntas frecuentes en dos columnas.

## Estructura de la home

La home engancha y reparte hacia tres salidas: **ver cómo funciona** (/transgest/#como-funciona), **ver precios** (/transgest/precios/) y **pedir la demo**. No repite lo que ya está contado en otras páginas.

1. Portada oscura asimétrica: texto, «Pedir demo gratuita» + «Descubre cómo funciona», tres datos (el «Desde 49 €» enlaza con los precios) y mesa de tráfico con un DeCA superpuesto.
2. Problemas en pestañas, cada uno con su pantalla redibujada y su enlace a la página de la función.
3. Banda verde «Descubre cómo funciona TransGest, pantalla a pantalla» → recorrido.
4. Mapa del programa por tarifas (todas / desde Go / Pro y Pro Intelligence) + tarjeta de IA. Se mantiene por sus enlaces internos.
5. Banda compacta de precios (no las tarjetas completas).
6. Por qué Gauna + los cuatro pasos para empezar.
7. Demo con formulario.
8. Preguntas frecuentes con enlaces a guías.

## Reglas para rediseños futuros

- **Solo aspecto.** Mismo contenido, mismos enlaces y mismo funcionamiento salvo que Manuel apruebe el cambio. Lo que quite o cambie una función se pregunta antes.
- **SEO intacto.** No se cambian título, descripción, H1, URL, datos estructurados (JSON-LD), preguntas frecuentes ni enlaces internos sin decirlo. Los títulos que fijan las pruebas (e-CMR, deca-2026, solicitar-demo) se respetan. Si una página pierde texto, que sea texto repetido en otra, y se mide (palabras y enlaces internos antes y después).
- **Archivos protegidos** (no se editan): `src/pages/contacto.astro`, `src/pages/api/contact.ts`, `src/content/blog/que-es-deca-transporte.md`, `src/content/blog/que-es-un-tms-transporte.md`, `public/robots.txt`.
- **Pruebas**: una prueba que falla se arregla arreglando la web, no la prueba. Solo se cambia una prueba cuando el funcionamiento cambia a propósito con la aprobación de Manuel, y se explica en el commit.
- **Ramas**: el trabajo va en una rama con su PR y vista previa de Vercel; a `main` (producción) solo cuando Manuel diga «sí, fusiona el PR #N».
- Tras publicar páginas muy cambiadas, pedir la indexación en Search Console y apuntarlo en `claude/seo-search-console.md` del proyecto.

## Antes de entregar

1. Capturas a **1440 px, 1000 px y 390 px** de cada página tocada, sin scroll horizontal y con las cifras alineadas.
2. Probar a mano lo interactivo (pestañas, teclado, puntos, Escape) también en móvil.
3. `node --test tests/*.test.mjs` y `npx astro build` sin errores; en el PR, esperar a que pasen todas las comprobaciones (incluida `browser-flow`).
4. Revisar con las skills `web-design-guidelines` y `design-taste-frontend` cuando estén disponibles.
