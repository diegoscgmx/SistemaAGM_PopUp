# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript, Supabase (PostgreSQL, Auth, RLS), Tailwind CSS + shadcn/ui, Zod, deploy en Vercel. Confirmado por Diego en el plan del proyecto.

## Users

- **Vendedor(a)**: trabaja en el stand de AguaMarina en ferias (pop-ups). Usa una sola tablet táctil, de pie, con clientes esperando. Su único trabajo es cobrar: armar el carrito, recibir uno o varios pagos y dar el cambio. No ve ventas pasadas ni totales del día.
- **Admin** (la compañera que cuadra caja): abre y cierra el día, cuadra el efectivo contra el fondo de C$3,500, anula ventas con motivo y prepara la lista para facturar en PCGROUP. Usa correo y contraseña, desde su celular o la misma tablet.

## Product Purpose

Reemplazar el cuaderno donde se anotaban a mano las ventas de feria. Éxito: cada venta queda registrada con sus productos, promociones y pagos sin errores de suma; el cierre del día cuadra; la lista para facturar sale sola.

## Positioning

Hecho a la medida de cómo vende AguaMarina en feria: catálogo distinto por feria, promos esporádicas que se aplican solas (2x1 mezclable entre productos), pagos "mitad y mitad", y una caja por día. No es un POS genérico de tienda.

## Operating Context

- Feria llena, ruido, luz variable (interior de centro comercial o exterior de día), una tablet en mostrador.
- Varios clientes a la vez: carritos abiertos en pestañas dentro de la misma tablet.
- Productos sin código de barras; se buscan por código (ej. `01-0078`) o por nombre.
- Internet por datos móviles, confiable según el equipo; sistema en línea.
- Moneda: córdobas (C$). Zona horaria America/Managua.

## Capabilities and Constraints

- Fuente de verdad del modelo: `docs/database.md` y la migración en `supabase/migrations/`.
- Montos en centavos enteros; la tablet calcula total y cambio con la misma lógica que la función `registrar_venta` del servidor, que recalcula y rechaza si difiere.
- Login de vendedor: elige su nombre y escribe un PIN de 6 dígitos; bloqueo de 15 min tras 5 intentos. Sin cierre por inactividad.
- Pagos: efectivo (con recibido y cambio, máximo uno por venta), tarjeta (últimos 4 dígitos), transferencia (referencia de 3 a 60 caracteres). La suma debe igualar el total.
- Una promo como máximo por producto (se valida al configurar). Tipos: NxM mezclable, porcentaje, precio especial.
- Ventas inmutables; las anula el admin desde su panel.
- Solo un día con caja abierta a la vez en todo el sistema.
- Pendiente: formato del exportable a PCGROUP (falta archivo de ejemplo).

## Brand Commitments

- Nombre: **AguaMarina**, "handmade jewelry" (joyería artesanal, Nicaragua).
- Logo en tipografía script, color turquesa `#3BB8BB` (muestreado del logo oficial `LOGO-SOLO.png`; no hay hex oficial).
- Referencia visual indicada por Diego: el sitio https://aguamarinanic.com/ (fondo blanco, fotografía cálida de joyas doradas, navegación en mayúsculas espaciadas, acento turquesa).

## Evidence on Hand

- Logo script turquesa (PNG 1200×302) y versión blanca sobre turquesa (avatar).
- Sin catálogo real todavía: cualquier producto en pantalla es de demostración y debe marcarse así.

## Product Principles

1. Cobrar rápido y sin error pesa más que cualquier adorno: cada toque cuenta con un cliente esperando.
2. El vendedor nunca decide precios ni promos; el sistema los aplica y los muestra con claridad.
3. El dinero cuadra siempre: lo que la pantalla dice es lo que el servidor guarda.
4. El vendedor no ve información sensible; la admin ve todo.

## Accessibility & Inclusion

Pantalla táctil: objetivos de toque de 48px o más, texto legible a un brazo de distancia, contraste AA, estados que no dependan solo del color.
