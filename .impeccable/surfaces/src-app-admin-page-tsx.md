---
version: 1
slug: "src-app-admin-page-tsx"
primary_target: "src/app/admin/page.tsx"
related_targets: []
---

# Panel de administración: la caja del día, ferias, catálogo, promociones, vendedores

Scope: /admin (Hoy), /admin/dias/[id], /admin/ferias, /admin/ferias/nueva, /admin/ferias/[id] (resumen, catálogo, promociones, datos), /admin/vendedores, /admin/ajustes. Mode: Operate.
Audience: la administradora, desde la tablet de la feria (horizontal) o su celular; varias veces al día durante la feria y unos minutos antes de cada feria para prepararla.
Job: preparar la feria (fechas, catálogo, promos, vendedores), abrir la caja, vigilar lo vendido, anular con motivo, cerrar con cuadre y revisar lo que se vendió.
Proof: datos reales de Supabase (feria de prueba); nada inventado en pantalla.
Constraints: DESIGN.md sin cambios (turquesa de acción con texto tinta, oro solo promos, una sola sombra, 48px mínimo). Sin modales: todo se edita en línea. Un solo día abierto; ventas inmutables. La exportación a PCGROUP queda fuera.
Open decisions: formato PCGROUP; cerrar sesiones abiertas al desactivar a un vendedor (hoy lo corta el RLS).

## Direction contract

THESIS: El cuaderno de caja, ordenado por días. El panel gira alrededor del día como una caja (abrir, vender, cerrar con cuadre) y rechaza el dashboard genérico de admin con barra lateral gris, tarjetas de métricas y tablas CRUD.

OWN-WORLD: El mismo mostrador de la caja: barra turquesa #3BB8BB con logo blanco y pestañas en tinta; fondo blanco con la capa panel #F3F8F8 para la columna de caja; listas tipo libro mayor separadas por líneas #DCE9E9, montos tabulares a dos decimales, chips de estado en píldora (Pendiente en panel, Abierta en marca-100 con texto marca-800, Cerrada en tinta/blanco), oro solo en descuentos y promociones. La losa del cuadre (marca si cuadra, error-fondo si falta, marca-50 si sobra) es el eco de la losa del cambio.

STORY: Antes de la feria, la admin crea la feria con sus fechas, pega el catálogo desde Excel o lo copia de otra feria, arma una promo 2x1 y da de alta a los vendedores con su PIN. El día de feria abre la caja con el fondo de C$3,500, mira lo vendido por método mientras atiende, anula una venta con motivo si hace falta y al final cuenta córdobas y dólares; la losa le dice si cuadra antes de confirmar el cierre. Si se equivocó, reabre con motivo.

FIRST VIEWPORT: Tablet horizontal en /admin: barra turquesa de 64px con pestañas Hoy · Ferias · Vendedores · Ajustes. Debajo, a la izquierda, feria y fecha del día con su chip de estado, el total vendido como el número más grande y la cinta de métodos (efectivo C$, dólares US$, tarjeta, transferencia); luego la lista de ventas. A la derecha, columna panel de 400px con la caja: abrir, cerrar con conteo y losa del cuadre, o el cierre hecho con reabrir.

FORM: seed: none (unavailable) — derivado de la caja existente: catálogo+ticket se vuelve ventas+caja.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
