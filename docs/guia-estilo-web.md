# Guía de estilo de gauna.es (rediseño 12/2026)

Lenguaje visual aprobado por Manuel el 06/12/2026 para toda la web pública.
El código vive en `src/styles/redesign.css` (cargado en `BaseLayout`, activo en todas las páginas; `redesign={false}` lo desactiva), en la paleta propia y la fuente de `tailwind.config` y en los componentes de `global.css`. La home y precios usan además las clases `.rd-*` (contenedor `<div class="storefront … rd">`); el resto de páginas heredan la paleta por las variables de `.storefront`.

## Idea general

- Elegante, limpio y comercial, pero **no tipo presentación**: nada de una diapositiva por pantalla con titular centrado.
- **Cada idea una sola vez en toda la web.** La home vende y deriva; el recorrido por dentro está en `/transgest/`, el detalle de tarifas en `/transgest/precios/` y el DeCA en sus propias páginas.
- Composición variada: portada asimétrica, bloques a dos columnas, pestañas, listas por filas, un ejemplo o una pantalla. Dos secciones seguidas no repiten la misma forma. Sin rejillas *bento* ni tres columnas iguales. Solo los precios van centrados.
- El producto se enseña con capturas reales dentro de una ventana del programa, siempre con la etiqueta «Datos demo».

## Lo que no se usa (pedido por Hafssa el 27/12/2026)

- Etiqueta pequeña encima de un título que ya se entiende.
- Flecha al final de los enlaces. Solo se queda «← Volver» cuando de verdad vuelve.
- Degradados ni halos de luz detrás de la portada; palabra del titular en otro color. Excepción: «transporte» y «almacenes» en la portada, porque señalan los dos programas.
- Pasos 1, 2, 3 en cajas iguales: se cuenta en prosa, con un ejemplo o con la pantalla.
- Preguntas frecuentes en acordeón: la respuesta va a la vista y, si se puede, donde aparece la duda. Excepción: /transgest/, donde son siete seguidas y van desplegables.
- Datos separados por puntos medios: se escribe la frase.
- Letra monoespaciada, y colores de fábrica de Tailwind (`slate`, `teal`, `amber`…).
- Pie en columnas de enlaces.

En Tailwind: `bosque` (verdes), `ambar`, `tinta` (grises y texto), `bosque-hondo` y `error`.

## Vídeos y fotos del programa

Desde el 28/12/2026 (pedido por Hafssa) la web enseña también pantallas reales, además de las redibujadas. Siempre con el componente `ProgramVideo.astro`:

- Se graban con una empresa inventada en el entorno de pruebas para agentes. Nunca con datos de un cliente, y la etiqueta «Datos inventados» va a la vista.
- Sin sonido, de menos de 25 segundos y de menos de 500 KB. Si la pantalla no se lee en un móvil, se graba otra versión con la vista de móvil.
- El vídeo se descarga solo cuando la persona llega a él, lleva botón de pausa y no arranca solo si tiene activado «reducir movimiento».
- Archivos en `public/media/programa/`. Uno por página como mucho, y enseña algo que el texto cuenta.

## Colores

Los verdes principales son de la marca y no se cambian. Los secundarios pueden ajustarse.

| Variable | Valor | Uso |
|---|---|---|
| `--rd-forest-deep` | `#072e25` | Portada, tarjeta recomendada, cierres y fondos oscuros |
| `--rd-forest` | `#0b4b3c` | Verde principal: enlaces, cifras, tarjeta de IA, foco de pestañas |
| `--rd-teal` | `#0f766e` | Puntos y detalles secundarios |
| `--rd-mint` | `#dcebe3` | Fondos suaves (tarjeta ancha del mapa, demo, chips «Datos demo») |
| `--rd-amber` | `#c8891f` | Acento: etiqueta «Recomendado», botón de Pro Intelligence, foco del teclado |
| `#f1c56f` | dorado claro | Enlaces sobre fondo oscuro y las dos palabras de la portada |
| `--rd-amber-soft` | `#f4e6c9` | Etiquetas «módulo» |
| `--rd-bg` | `#f7f9f8` | Fondo de página: blanco con un toque de verde (sin sepia ni papel cálido) |
| `--rd-surface` | `#ffffff` | Tarjetas y paneles |
| `--rd-sunk` | `#edf2ef` | Bandas alternas (precios, comparativa) |
| `--rd-line` | `#dbe3df` | Bordes y separadores finos |
| `--rd-ink` | `#0f1a16` | Texto principal, botón principal y pie de página |
| `--rd-muted` | `#56625c` | Texto secundario |

Reglas: sin colores sueltos en el código, siempre las variables; el dorado se usa poco y solo para destacar; sobre fondo oscuro el texto va en blanco y los secundarios en `#c4d8ce` / `#8fb3a3`.

## Tipografía

- **Onest** (variable) para titulares y texto. Titulares en peso 500 con interletraje según el tamaño: −0,022 em los más grandes, −0,012 em los pequeños y nada en el texto.
- Una sola familia en toda la web. Las etiquetas pequeñas, de 13 px o más y en minúscula normal.
- Tamaños: H1 hasta 72–80 px; H2 hasta 48 px en la home (58 px en precios); H3 20–24 px; texto 16–17 px; entradilla 17–19 px.
- Cifras con `font-variant-numeric: tabular-nums`. Formato español: `49 €`, `1.210,00 €`, DD/MM/AAAA.
- Titulares con `text-wrap: balance` y párrafos con `text-wrap: pretty`. Mayúscula solo al principio de la frase (no *Title Case*).

## Componentes

- **Botones**: 48 px de alto y esquinas de 8 px, como en el programa. Principal en tinta `--rd-ink` (verde al pasar el ratón); secundario con borde fino; sobre fondo oscuro, blanco. Un botón por bloque; la segunda opción es un enlace subrayado.
- **Enlaces**: verde principal, siempre subrayados y sin flecha.
- **Ventana del programa**: barra con tres puntos, ruta («TransGest / Mesa de tráfico») y chip «Datos demo»; esquinas de 16 px y sombra verde suave.
- **Tarjetas**: blancas, borde fino `--rd-line`, radio 20 px, sin cajas grises rellenas.
- **Etiquetas de estado**: lo único con forma de píldora («Ejemplo», «módulo», «Recomendado»).
- **Listas**: filas separadas por líneas finas (`.filas`), sin números ni cajas.
- **Pestañas**: lista a la izquierda con línea verde bajo la activa y panel con captura a la derecha; en móvil se deslizan en horizontal. Sin JavaScript se ven todos los paneles.
- **Preguntas frecuentes**: pregunta y respuesta a la vista (`.duda`), salvo en /transgest/ (`details`); se conserva el JSON-LD.
- **Cabecera**: TransGest y Planner junto al logotipo, más grandes, y el resto detrás de una línea; a la derecha solo «Acceso clientes» y «Demo gratuita» (el teléfono está en el pie y en WhatsApp).
- **Pie**: fondo tinta, enlaces en filas por grupo. No se quita ninguno: Google los usa.

## Movimiento

- Entrada de la portada una vez al cargar (aparece y sube 18 px).
- Al pasar el ratón: botones suben 1 px, tarjetas 2 px, capturas se amplían un 2 %, el DeCA de la portada se endereza.
- Un único «momento» por página (en la home, las pestañas de problemas).
- Todo se desactiva con «reducir movimiento» (`prefers-reduced-motion`). Nunca `transition: all`.

## Accesibilidad y calidad

- Foco visible con contorno dorado; objetivos táctiles de al menos 44–48 px.
- Imágenes con `width` y `height`; la de portada con `fetchpriority="high"`, el resto `loading="lazy"`.
- Comprobar siempre a **1440 px y 390 px**, sin desplazamiento horizontal, y pasar las pruebas (`node --test tests/*.test.mjs`).
- Revisar accesibilidad y formularios con la skill `web-design-guidelines`. En aspecto manda esta guía.

## Página de TransGest (/transgest/)

- Portada con el logotipo, la H1 y la frase de modelo de precio.
- **Recorrido interactivo** (`src/lib/product-tour.mjs`): seis pantallas **redibujadas en HTML** (pedidos, mesa de tráfico, dashboard, finanzas, informes y DeCA), simplificadas y con datos de ejemplo, para no enseñar el programa real al 100 %. Puntos numerados anclados a cada elemento (`data-target` → `data-anchor`), leyenda debajo, pequeñas animaciones (un pedido cambia de estado, una carga entra en la mesa, las barras crecen) y reproducción automática opcional (7 s por pantalla, se para al tocar algo y no arranca con «reducir movimiento»).
- Pro Intelligence se enseña con una bandeja IA dibujada, marcada como ejemplo ilustrativo.
- Capacidades en filas que llevan a su pantalla del recorrido, Pro Intelligence, cómo empezamos, banda compacta de precios (el detalle está en /transgest/precios/), DeCA y preguntas frecuentes.

## Estructura de la home

1. Portada oscura con los dos programas: titular y dos tarjetas iguales, TransGest y Planner, cada una con su pantalla y enlaces a su página y a su precio (24/12/2026).
2. Problemas en pestañas, cada uno con su captura (TransGest).
3. Mapa del programa por tarifas (todas / desde Go / Pro y Pro Intelligence) con las dudas de cada tarifa, y la IA contada con un correo que acaba en pedido (TransGest).
4. Por qué Gauna + cómo se empieza, en prosa, con sus dudas.
5. Demo con formulario y enlace a la demo de Planner.
6. Enlaces a guías en una frase. Las preguntas frecuentes van repartidas por la página.

La home y el menú general no enseñan precios: cada programa enseña el suyo en su página.
