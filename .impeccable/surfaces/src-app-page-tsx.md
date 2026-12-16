---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/login/page.tsx"]
---

# Caja de feria: login con PIN y pantalla de venta

Scope: /login (vendedor con PIN, acceso de admin) y / (venta). Mode: Operate (login is a rare brand moment inside Operate).
Audience: vendedor(a) de AguaMarina en una feria, tablet en mostrador, de pie, con clientes esperando.
Job: armar carrito, cobrar con uno o varios pagos, dar el cambio, sin errores. Varios clientes en pestañas.
Constraints: touch targets >= 48px, landscape tablet first (1024-1366 wide), portrait must work; money in centavos; no sensitive totals for vendedor.

## Direction contract

THESIS: A jeweller's counter, not a supermarket register. The surface owns the brand's turquoise-and-white calm from aguamarinanic.com and refuses the grey POS grid with a blue accent and modal payment dialogs.

OWN-WORLD: White ground, cool turquoise-tinted neutrals (#F3F8F8 panels, #DCE9E9 lines), brand turquoise #3BB8BB as the action fill with deep-sea ink #062A2B text, deep turquoise #1A7477 for selected text and links, jewellery gold (#8A6A1F on #FBF3DF) reserved for promotions and savings, script logo as the only ornament. Montserrat throughout, uppercase tracked small labels as on the site's navigation, tabular numerals for every amount.

STORY: The seller taps who they are and types a 6-digit PIN on a big keypad. On the sale screen they find a piece by code or name, tap it, see the ticket build with promos applied by themselves, tap Cobrar, split the payment if needed, read the change in large type and start the next customer.

FIRST VIEWPORT: Login: left half drenched in brand turquoise with the white script logo and "handmade jewelry"; right half white with "¿Quién vende hoy?" name tiles, then the PIN pad in place. Sale: top bar (logo, feria y fecha, vendedor, salir); left 60% catalog with a large search field and a grid of piece tiles (código, nombre, precio); right 40% ticket panel with customer tabs, lines with steppers, savings rows in gold, totals and a full-width turquoise "Cobrar C$…" button anchored at the bottom.

FORM: seed: none (pinned) — world: "Puedes usar de referencia el diseño de la pagina web" (aguamarinanic.com) plus the supplied script logo. First-surface experience, in Diego's confirmed words: "el sistema permitra varias pestañas a la vez", "que permita adjuntar mas de un metodo de pago en una venta", "que a la hora de pagar con efectivo te muestre en pantalla el cambio", "Me parece bien el pin de 6 digitos con bloqueo a 5 intentos fallidos", "Lo del login del vendedor me parece correcto un pin corto".

SIGNATURE: The catalog answers the ticket's promotions: when a 2x1 group is incomplete, every tile in that promo shows a gold "la siguiente gratis" tag and the ticket shows "Agrega 1 más: sale gratis". Payment happens in place in the ticket panel (no modal), and the change due lands as the largest number on screen.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
