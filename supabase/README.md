# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Recuperar la contraseña de la admin

La admin pide el enlace en `/admin/login` → «¿La olvidaste?». El enlace abre
`/auth/confirmar`, que inicia la sesión y lleva a `/admin/nueva-contrasena`.
Solo se envía a cuentas con perfil `admin` activo (los vendedores tienen correos
internos que no reciben mensajes).

Configuración del proyecto remoto, en el panel de Supabase:

1. **Authentication → URL Configuration**
   - *Site URL*: la dirección pública de la app (por ejemplo `https://caja.aguamarinanic.com`).
   - *Redirect URLs*: agrega `https://<tu-dominio>/auth/confirmar` y, para probar en tu PC,
     `http://localhost:3000/auth/confirmar`. Sin esto Supabase manda al Site URL y el enlace no sirve.
2. **Authentication → Emails → Reset password** (recomendado): cambia el enlace de la plantilla por
   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Crear contraseña nueva</a>
   ```
   Con la plantilla por defecto el enlace solo funciona en el mismo navegador donde se pidió
   (por ejemplo: lo pide en la tablet y lo abre en su celular → «Ese enlace ya no sirve»).
   Con esta funciona en cualquier aparato.
3. **Authentication → Emails → SMTP Settings**: antes de usarlo en serio, configura un SMTP propio.
   El servicio de correo incluido en Supabase solo envía a los miembros del equipo del proyecto
   y muy pocos correos por hora.

Si la app vive detrás de un proxy que cambia el dominio, define `NEXT_PUBLIC_SITE_URL` en el entorno.
