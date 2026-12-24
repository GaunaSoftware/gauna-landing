# Guía de estilo de gauna.es (rediseño 12/2026)

Lenguaje visual aprobado por Manuel el 06/12/2026 para toda la web pública.
El código vive en `src/styles/redesign.css` (cargado en `BaseLayout`, activo en todas las páginas; `redesign={false}` lo desactiva), en la escala `slate` y las fuentes de `tailwind.config` y en los componentes de `global.css`. La home y precios usan además las clases `.rd-*` (contenedor `<div class="storefront … rd">`); el resto de páginas heredan la paleta por las variables de `.storefront`.

## Idea general

- Elegante, limpio y comercial, pero **no tipo presentación**: nada de una diapositiva por pantalla con titular centrado.
- **Cada idea una sola vez en toda la web.** La home vende y deriva; el recorrido por dentro está en `/transgest/`, el detalle de tarifas en `/transgest/precios/` y el DeCA en sus propias páginas.
- Composición variada: portada asimétrica, bloques a dos columnas con titular fijo a un lado, pestañas y rejillas tipo *bento*. Solo los precios van centrados.
- El producto se enseña con capturas reales dentro de una ventana del programa, siempre con la etiqueta «Datos demo».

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
| `--rd-sunk` | `#edf2ef` | Bandas alternas (precios, comparativa) |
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
- **Ventana del programa**: barra con tres puntos, ruta en mono («TransGest / Mesa de tráfico») y chip «Datos demo»; esquinas de 16 px y sombra verde suave.
- **Tarjetas**: blancas, borde fino `--rd-line`, radio 20 px, sin cajas grises rellenas.
- **Chips**: píldoras con borde casi invisible; las de módulo llevan la etiqueta dorada en mono.
- **Listas numeradas**: número en mono o número grande fino (`.rd-big-num`) y filas separadas por líneas, sin cajas.
- **Pestañas**: lista a la izquierda con línea verde bajo la activa y panel con captura a la derecha; en móvil se deslizan en horizontal. Sin JavaScript se ven todos los paneles.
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

- Portada con el logotipo, la H1 y la frase de modelo de precio.
- **Recorrido interactivo** (`src/lib/product-tour.mjs`): seis pantallas **redibujadas en HTML** (pedidos, mesa de tráfico, dashboard, finanzas, informes y DeCA), simplificadas y con datos de ejemplo, para no enseñar el programa real al 100 %. Puntos numerados anclados a cada elemento (`data-target` → `data-anchor`), leyenda debajo, pequeñas animaciones (un pedido cambia de estado, una carga entra en la mesa, las barras crecen) y reproducción automática opcional (7 s por pantalla, se para al tocar algo y no arranca con «reducir movimiento»).
- Pro Intelligence se enseña con una bandeja IA dibujada, marcada como ejemplo ilustrativo.
- Capacidades en tarjetas que llevan a su pantalla del recorrido, Pro Intelligence, cómo empezamos, banda compacta de precios (el detalle está en /transgest/precios/), DeCA y preguntas frecuentes.

## Estructura de la home

1. Portada oscura con los dos programas: titular y dos tarjetas iguales, TransGest y Planner, cada una con su pantalla y enlaces a su página y a su precio (24/12/2026).
2. Problemas en pestañas, cada uno con su captura (TransGest).
3. Mapa del programa por tarifas (todas / desde Go / Pro y Pro Intelligence) + tarjeta de IA (TransGest).
4. Por qué Gauna + los cuatro pasos para empezar.
5. Demo con formulario y enlace a la demo de Planner.
6. Preguntas frecuentes con enlaces a guías.

La home y el menú general no enseñan precios: cada programa enseña el suyo en su página.
