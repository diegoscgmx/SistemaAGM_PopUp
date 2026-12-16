---
version: 1
slug: "src-app-admin-login-page-tsx"
primary_target: "src/app/admin/login/page.tsx"
related_targets: ["src/app/admin/nueva-contrasena/page.tsx","src/app/login/LoginCaja.tsx"]
---

# Acceso de administración: entrar, recuperar y crear contraseña

Scope: /admin/login (entrar, pedir enlace, enlace enviado), /admin/nueva-contrasena, y el enlace discreto desde /login. Mode: Operate (brand moment, igual que el login de la caja).
Audience: la administradora, desde su celular o desde la misma tablet de la feria, pocas veces por semana.
Job: entrar con correo y contraseña sin dudas; si olvidó la contraseña, pedir un enlace y crear una nueva sin ayuda.
Constraints: no confundir a los vendedores (su login es nombre + PIN); objetivos de 48px; sin saltos de diseño al mostrar errores; mismo sistema visual que /login.
Open decisions: plantilla del correo de recuperación en Supabase (token_hash para abrir el enlace en otro aparato); SMTP propio antes de producción.

## Direction contract

THESIS: La misma puerta de la joyería, otra llave. El acceso de administración hereda el mostrador turquesa y blanco del login de la caja y rechaza la pantalla de login genérica de SaaS (tarjeta centrada sobre gris, logo pequeño, "Sign in to your account").

OWN-WORLD: Panel de marca turquesa #3BB8BB con el logo script en blanco y la píldora tinta/10 que dice "Administración" en lugar de "Caja de feria"; lado blanco con campos de 56px, borde #DCE9E9, foco #1A7477 con anillo #D9F0F0, botón turquesa con texto tinta #062A2B, enlaces en turquesa profundo. Montserrat, etiquetas de campo en mayúsculas espaciadas. Sin sombras.

STORY: Desde la tablet, la admin toca "Acceso de administración" al pie del login de vendedores; en su celular abre /admin/login. Escribe correo y contraseña (puede ver lo que escribe y la avisa si tiene mayúsculas activadas) y entra. Si la olvidó, toca "¿La olvidaste?", el correo pasa al paso siguiente, recibe el enlace y crea una contraseña nueva con requisitos que se marcan mientras escribe.

FIRST VIEWPORT: Tablet horizontal: 5/12 turquesa con logo y píldora "Administración"; 7/12 blanco con "Administración", subtítulo, Correo, Contraseña con "¿La olvidaste?" a la derecha de la etiqueta, botón "Entrar" de ancho completo y "Volver a la caja" abajo. Celular: franja turquesa compacta arriba y el formulario debajo.

FORM: seed: none (pinned) — "Primero realiza el login utilizando las skills de diseño instaladas, junto con el logo y hexcode anteriormente utilizados." Extiende la superficie /login existente.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
