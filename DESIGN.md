---
name: AguaMarina · Caja de feria
description: Caja táctil para vender joyería artesanal en ferias, con la calma turquesa y blanca de la marca.
colors:
  marca: "#3bb8bb"
  marca-hondo: "#32a5a8"
  marca-50: "#eef8f8"
  marca-100: "#d9f0f0"
  marca-200: "#b3e1e2"
  marca-700: "#1a7477"
  marca-800: "#155c5e"
  marca-900: "#0e4244"
  tinta: "#062a2b"
  fondo: "#ffffff"
  panel: "#f3f8f8"
  linea: "#dce9e9"
  texto: "#1c2b2b"
  suave: "#566767"
  oro: "#8a6a1f"
  oro-fondo: "#fbf3df"
  oro-linea: "#ecd9a8"
  error: "#b42318"
  error-fondo: "#fef3f2"
typography:
  cambio:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1"
  total:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "\"tnum\" 1"
  titulo:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.25
  accion:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 600
    lineHeight: 1.2
  item:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.35
  cuerpo:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.375
  meta:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.35
  etiqueta:
    fontFamily: "Montserrat, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    letterSpacing: "0.14em"
rounded:
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  3xl: "24px"
  full: "9999px"
spacing:
  toque: "48px"
  boton-grande: "64px"
  tecla: "72px"
  campo: "56px"
  hueco: "12px"
  margen-panel: "20px"
components:
  boton-cobrar:
    backgroundColor: "{colors.marca}"
    textColor: "{colors.tinta}"
    typography: "{typography.accion}"
    rounded: "{rounded.2xl}"
    height: "64px"
  boton-cobrar-hover:
    backgroundColor: "{colors.marca-hondo}"
  boton-cobrar-disabled:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.suave}"
  boton-siguiente:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.fondo}"
    typography: "{typography.accion}"
    rounded: "{rounded.2xl}"
    height: "64px"
  boton-siguiente-hover:
    backgroundColor: "{colors.marca-900}"
  boton-confirmar-destructivo:
    backgroundColor: "{colors.error}"
    textColor: "{colors.fondo}"
    rounded: "{rounded.2xl}"
    height: "64px"
  boton-texto:
    textColor: "{colors.marca-700}"
    rounded: "{rounded.xl}"
    height: "48px"
    padding: "0 12px"
  tile-producto:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.texto}"
    rounded: "{rounded.2xl}"
    padding: "16px"
    height: "128px"
  tile-producto-en-ticket:
    backgroundColor: "{colors.marca-50}"
  tecla-pin:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.texto}"
    rounded: "{rounded.2xl}"
    height: "72px"
  campo:
    backgroundColor: "{colors.fondo}"
    textColor: "{colors.texto}"
    rounded: "{rounded.xl}"
    height: "56px"
  campo-busqueda:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.2xl}"
    height: "56px"
  chip-promo:
    backgroundColor: "{colors.oro-fondo}"
    textColor: "{colors.oro}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  chip-promo-activa:
    backgroundColor: "{colors.oro}"
    textColor: "{colors.fondo}"
  losa-cambio:
    backgroundColor: "{colors.marca}"
    textColor: "{colors.tinta}"
    typography: "{typography.cambio}"
    rounded: "{rounded.3xl}"
    padding: "24px"
  barra-superior:
    backgroundColor: "{colors.marca}"
    textColor: "{colors.tinta}"
    height: "64px"
---

# Design System: AguaMarina · Caja de feria

## Overview

**Creative North Star: "El mostrador del joyero"**

Una caja de feria que se siente como el mostrador de una joyería y no como la registradora de un supermercado. Fondo blanco, neutros fríos teñidos de turquesa y el turquesa del logo como único color de acción; el logo script es el único adorno. Todo lo demás está al servicio de cobrar rápido y sin error, de pie, con un cliente esperando y a un brazo de distancia de la tablet.

La jerarquía la marca el dinero: cada monto usa numerales tabulares, el total del ticket es el número más grande del panel y, al cobrar en efectivo, el cambio a entregar es el número más grande de toda la pantalla. El cobro ocurre en el mismo panel del ticket; no hay diálogos modales. Se rechaza la cuadrícula gris de POS genérico con acento azul y los diálogos de pago encima de la venta.

**Key Characteristics:**
- Turquesa `marca` como relleno de acción, siempre con texto `tinta`; turquesa profundo `marca-700` para texto, iconos y selección.
- Oro reservado exclusivamente a promociones y ahorros.
- Montserrat en todo, numerales tabulares en todo monto, etiquetas pequeñas en mayúsculas espaciadas como en la navegación del sitio.
- Objetivos de toque de 48px como mínimo; acciones principales de 64px; teclas del PIN de 72px.
- Plano: una sola sombra, la del botón de cobro.
- Movimiento corto y de salida (ease-out), con una sola llegada con peso: la del cambio.

## Colors

Blanco y turquesa fríos, con un oro de joyería que solo aparece cuando hay una promoción.

### Primary
- **Turquesa AguaMarina** (#3bb8bb): relleno de la acción principal (Cobrar, Registrar venta), barra superior, panel de marca del login y losa del cambio. Muestreado del logo oficial.
- **Turquesa hondo** (#32a5a8): solo hover de los botones turquesa; un paso más hondo, nunca más claro (el claro se veía chillón en pantallas saturadas).
- **Tinta marina** (#062a2b): texto e iconos sobre turquesa; relleno del botón "Siguiente cliente".
- **Turquesa profundo** (#1a7477): texto de acción (botones de texto, códigos de producto), iconos de método de pago, borde de pestaña activa, foco, contadores con texto blanco.
- **Turquesa 800 / 900** (#155c5e / #0e4244): texto sobre `marca-100` y hover de enlaces o del botón oscuro.
- **Turquesa 50 / 100 / 200** (#eef8f8 / #d9f0f0 / #b3e1e2): fondos de selección y hover, anillo de foco de campos, borde punteado de "Falta", selección de texto.

### Tertiary
- **Oro de joyería** (#8a6a1f) sobre **Crema oro** (#fbf3df), con borde **Oro claro** (#ecd9a8): chips de promoción en el catálogo, descuento por línea, fila "Promociones" del total y avisos "Agrega 1 más". El chip pasa a oro sólido con texto blanco cuando el grupo de promo está incompleto ("¡La siguiente gratis!").

### Neutral
- **Blanco** (#ffffff): fondo general, tiles, tarjetas de pago, pie del ticket.
- **Panel** (#f3f8f8): franja de pestañas de clientes, campo de búsqueda en reposo, teclas del PIN, estado deshabilitado del botón de cobro.
- **Línea** (#dce9e9): todos los bordes y divisores.
- **Texto** (#1c2b2b): texto principal y montos.
- **Suave** (#566767): texto secundario, etiquetas de campo, iconos inactivos.
- **Error** (#b42318) sobre **Error fondo** (#fef3f2): mensajes de error y el segundo toque de las acciones destructivas.

### Named Rules
**The Tinta Sobre Turquesa Rule.** Todo texto sobre `marca` es `tinta` (#062a2b), nunca blanco: el blanco sobre #3bb8bb no pasa AA. El logo invertido a blanco es la única excepción, porque es una marca y no texto de lectura.

**The Oro Es Promoción Rule.** El oro aparece solo donde hay una promoción o un ahorro. Si no es una promo, no es oro: ni destacados, ni insignias, ni estados.

**The Turquesa Profundo Para Leer Rule.** Cuando el turquesa es texto, icono o borde de selección, es `marca-700`; el turquesa de marca es relleno, nunca texto sobre blanco.

## Typography

**Fuente única:** Montserrat (vía `next/font`, variable `--font-montserrat`), con `ui-sans-serif, system-ui, sans-serif` de respaldo. Geométrica y limpia como la navegación de aguamarinanic.com; los pesos 400, 500 y 600 hacen toda la jerarquía. El `body` activa `"tnum" 1` y cada monto lleva además la clase `.numeros` (`tabular-nums`) para que las columnas alineen.

### Hierarchy
- **Cambio** (600, 3.5rem en la confirmación y 3rem en el pie del cobro, line-height 1, tracking -0.02em): solo el cambio a entregar. Es el número más grande de la pantalla.
- **Total / Título** (600, 1.75rem): total del ticket; títulos del login ("¿Quién vende hoy?"); dígitos del PIN (500). El total a cobrar en el panel de pago baja a 1.5rem para ceder ante el cambio; el título de venta registrada usa 1.375rem.
- **Acción** (600, 1.1875rem): texto de los botones de 64px.
- **Ítem** (600, 1.0625rem): precio en el tile, métodos de pago, títulos de estado vacío; los nombres de vendedor usan 500.
- **Cuerpo** (500, 0.9375rem, leading-snug): nombres de producto, pestañas, botones secundarios, mensajes.
- **Meta** (400, 0.8125rem): código y precio unitario de la línea, contador de resultados, fecha de la feria. Los códigos de producto en tiles suben a 600 con tracking 0.04em en `marca-700`.
- **Etiqueta** (600, 0.6875rem, tracking 0.14em, mayúsculas, clase `.etiqueta`): etiquetas de campo (¿Cuánto da el cliente?, Monto, Últimos 4, Correo) y la insignia "Admin".

**The Montos Completos Rule.** En columnas y filas de montos, siempre dos decimales (`C$1,368.00`) para que alineen; la forma corta sin `.00` (`formatoCordobas(v, { corto: true })`) solo vale para etiquetas sueltas: precio en el tile y billetes sugeridos.

## Layout

Tablet horizontal primero (1024 a 1366 de ancho), vertical funcional. Pantalla de venta a altura completa (`h-dvh`, sin scroll de página): barra superior de 64px; debajo, catálogo a la izquierda y ticket a la derecha con ancho fijo de 420px (460px desde 1280px). Por debajo de 1024px el ticket se apila abajo con 50% de la altura. Cada columna hace scroll propio con `overscroll-contain`.

Catálogo en cuadrícula `repeat(auto-fill, minmax(164px, 1fr))` con hueco de 12px; márgenes laterales de 16px (24px desde 768px). Ticket con márgenes de 16px (20px desde 768px). El login divide 5:7 desde 768px: panel turquesa de marca a la izquierda, acceso en blanco a la derecha con ancho máximo de 440px (teclado PIN, 340px).

Ritmo de espaciado en múltiplos de 4px: 8 y 12px entre controles hermanos, 12 a 16px dentro de tarjetas, 32px antes de bloques de contenido nuevo. Breakpoints de Tailwind por defecto (640, 768, 1024, 1280).

## Elevation & Depth

Plano con capas tonales: blanco sobre `panel`, separados por bordes `linea` de 1px. Hay una sola sombra en todo el sistema.

**Shadow Vocabulary**
- **Sombra de cobro** (`0 6px 16px -8px rgb(26 116 119 / 0.6)`): solo los botones turquesa de 64px (Cobrar, Registrar venta), para anclarlos al pie del panel. Desaparece en deshabilitado.

**The Una Sombra Rule.** Ninguna otra superficie levanta sombra: tiles, tarjetas de pago y pestañas se separan con borde y tono, no con elevación.

## Shapes

Esquinas suaves y generosas, coherentes con una joyería y fáciles de leer como botones al dedo. 12px (`xl`) para controles compactos: campos, stepper, botones de texto y de icono, billetes sugeridos, pestañas. 16px (`2xl`) para superficies tocables grandes: tiles de producto, botones de 64px, teclas del PIN, tarjetas de pago, búsqueda. 24px (`3xl`) solo para la losa del cambio en la confirmación. Píldora completa para chips de promo, contadores e insignias. 8px (`lg`) para la píldora de descuento por línea y el botón de descartar pestaña.

Bordes de 1px en `linea`; el seleccionado pasa a `marca` (tile en ticket, con `ring-1`) o `marca-700` (pestaña activa, billete elegido). El borde punteado `marca-200` se usa solo para el bloque "Falta C$… Cobrar con:".

## Components

### Botones
Firmes, grandes y con respuesta inmediata al dedo.
- **Cobrar / Registrar venta:** ancho completo, 64px de alto, `marca` con texto `tinta`, 16px de radio, sombra de cobro; hover `marca-hondo` (un paso más hondo, nunca más claro); deshabilitado `panel` con texto `suave` y sin sombra. Cobrar muestra el total ("Cobrar C$1,368.00").
- **Siguiente cliente:** misma forma, relleno `tinta` con texto blanco, hover `marca-900`. Recibe el foco al registrar la venta.
- **Botón de texto:** 48px de alto, `marca-700` (o `suave` para "Volver"), hover `marca-50` de fondo.
- **Botón de icono:** 48 x 48px, icono de 18 a 20px en `suave`, hover `marca-50`; en acciones de quitar, hover `error-fondo` con icono `error`.
- **Destructivo de dos toques:** vaciar ticket y descartar un cliente con piezas. El primer toque convierte el icono en "¿Vaciar?" / "¿Descartar?" sobre `error` con texto blanco; el segundo ejecuta. Vaciar vuelve solo a reposo tras 3s.
- **Presionado:** todo lo tocable lleva `.presionable`: `scale(0.97)` al presionar, transform 140ms con ease de salida, colores 160ms.

### Tile de producto
Código arriba en `marca-700`, nombre en hasta tres líneas, precio corto abajo a la izquierda y chip de promo a la derecha. Mínimo 128px de alto, 16px de padding, borde `linea`. Con piezas en el ticket: fondo `marca-50`, borde y anillo `marca`, contador circular `marca-700` con la cantidad.

### Chip de promoción
Píldora 0.75rem/600: `oro` sobre `oro-fondo` con borde `oro-linea` (ej. "2x1", "−10%"). Cuando falta una pieza para completar el 2x1, todo tile de esa promo cambia a oro sólido con "¡La siguiente gratis!".

### Pestañas de clientes
Franja `panel` encima del ticket. Pestaña de 48px: activa con fondo blanco y borde `marca-700`, contador `marca-700`; inactiva sin borde, texto `suave`. "+ Cliente" como botón de texto.

### Línea del ticket
Nombre 0.9375rem/500, código y precio unitario en meta, subtotal a la derecha en 600. Stepper con borde `linea` y botones de 48px; con cantidad 1, el menos se vuelve papelera. El descuento aplicado va en píldora oro de 8px. Entra con `entrar-linea` (200ms, 4px desde arriba).

### Campos
56px de alto, radio 12px, borde `linea`, texto 1.0625 a 1.25rem; los montos llevan prefijo "C$" en `suave` y peso 600. Foco: borde `marca-700` más anillo de 4px `marca-100`. La búsqueda descansa en `panel` y pasa a blanco al enfocar. Etiqueta encima con `.etiqueta` en `suave`.

### Tarjeta de pago
Fieldset blanco, borde `linea` (borde `error/40` si hay error), radio 16px, padding 14px. Icono del método en `marca-700`, nombre, quitar a la derecha. Efectivo muestra un solo campo, "¿Cuánto da el cliente?" (vacío = exacto), y billetes sugeridos de 48px ("Exacto", redondeos) solo si es el último pago; el elegido toma borde `marca-700` y fondo `marca-50`. El efectivo trae un selector C$ / US$ (dólares vive dentro de Efectivo; uno de cada moneda por venta, cada una con su propio pago). Con un solo pago no se pide monto: cubre el total. Con varios, el último toma lo que falta y los anteriores muestran "Monto"; el efectivo cubre lo que da el cliente. Sin botón de dividir: el pago mixto nace de "Falta C$X. Cobrar el resto con:" o de "Pagar una parte con otro método".

### Losa del cambio (componente firma)
El cambio a entregar vive en el pie del panel de cobro como losa `marca` con texto `tinta`: "Cambio a entregar" y el monto a 3rem. Tras registrar, reaparece a 3.5rem en una losa de 24px de radio que llega con `aparecer-cambio` (360ms, 10px y escala 0.96, 90ms de retraso). Es la única llegada con peso del sistema.

### Teclado PIN
Cuadrícula 3 x 4 con hueco de 12px; teclas de 72px, `panel` con dígito 1.75rem/500, hover `marca-50`, presionado `marca-100`; la tecla borrar va sin fondo. El dígito entra en `pointerdown`. Seis puntos de 16px con borde `marca-700` que se rellenan; un PIN errado sacude la fila (`sacudir`).

### Barra superior
64px, relleno `marca`, texto `tinta`. Logo blanco de 118px, feria y fecha tras un divisor `tinta/15`, vendedor, insignia "Admin" (etiqueta sobre `tinta/10`) y "Salir" a la derecha.

## Do's and Don'ts

### Do:
- **Do** usar `tinta` (#062a2b) para todo texto sobre `marca` (#3bb8bb).
- **Do** usar `marca-700` (#1a7477) cuando el turquesa sea texto, icono o borde de selección.
- **Do** reservar `oro` (#8a6a1f) sobre `oro-fondo` (#fbf3df) para promociones y ahorros, y solo para eso.
- **Do** dar a todo lo tocable al menos 48px; 64px a las acciones principales del panel.
- **Do** poner `.presionable` en todo botón: `scale(0.97)` al presionar, sin transform con movimiento reducido.
- **Do** animar con `cubic-bezier(0.23, 1, 0.32, 1)` y por debajo de 300ms (140 a 240ms en la práctica); las excepciones son la llegada del cambio (360ms) y la sacudida del PIN errado (380ms).
- **Do** cobrar dentro del panel del ticket, intercambiando paneles con un fundido de 220ms (20px y blur de 3px; salida 140ms).
- **Do** hacer del cambio a entregar el número más grande de la pantalla de cobro.
- **Do** pedir un segundo toque, en rojo `error`, antes de vaciar un ticket o descartar un cliente con piezas.
- **Do** mostrar montos con `.numeros` y dos decimales en columnas.

### Don't:
- **Don't** poner texto blanco sobre `marca` (#3bb8bb): no pasa AA.
- **Don't** usar oro para destacar nada que no sea una promoción.
- **Don't** abrir diálogos modales para cobrar.
- **Don't** añadir sombras fuera de los botones de cobro.
- **Don't** usar la cuadrícula gris de POS genérico ni un acento azul.
- **Don't** poner rótulos en mayúsculas encima de títulos: `.etiqueta` es para etiquetas de campo e insignias de estado.
- **Don't** confiar en el color solo para un estado: los seleccionados cambian borde, fondo y llevan contador; la confirmación destructiva cambia también el texto.
