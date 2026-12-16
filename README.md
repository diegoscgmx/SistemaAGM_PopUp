# AguaMarina · Caja de feria

Registro de ventas en ferias desde una tablet: login de vendedor con PIN, carritos en pestañas, promociones automáticas, pagos divididos y cambio.

- Modelo de datos: [`docs/database.md`](docs/database.md) (fuente de verdad).
- Producto y marca: [`PRODUCT.md`](PRODUCT.md).

## Arrancar en tu PC

1. Copia `.env.example` como `.env.local` y completa `SUPABASE_SECRET_KEY` y `PIN_SECRET`.
2. Aplica las migraciones pendientes: `npx.cmd supabase db push --remote`.
3. Instala y levanta:

```powershell
npm.cmd install
npm.cmd run dev
```

Abre http://localhost:3000. Sin datos en Supabase puedes revisar el diseño en `/demo` (venta) y `/demo/login`, que usan productos inventados y solo existen en desarrollo.

## Usuarios (mientras no exista el panel de admin)

```powershell
node --env-file=.env.local scripts/usuarios.mjs admin "Nombre" correo@ejemplo.com "contraseña-larga"
node --env-file=.env.local scripts/usuarios.mjs vendedor "Ana López" 123456
node --env-file=.env.local scripts/usuarios.mjs pin <perfil_id> 654321
node --env-file=.env.local scripts/usuarios.mjs lista
```

## Datos de prueba

```powershell
node --env-file=.env.local scripts/datos-prueba.mjs
```

Crea la "Feria de prueba" con la caja de hoy abierta, productos `PRUEBA-xx`, un 2x1 y un 10%, y dos vendedores de prueba (PIN 111111 y 222222). Las ventas que se hagan ahí quedan guardadas (solo se anulan). Antes de la primera feria real, cierra ese día y desactiva a los vendedores de prueba.

## Pruebas

```powershell
npm.cmd test
```

La lógica de `src/lib/venta/calculo.ts` replica la función `registrar_venta` de la base de datos. Si cambias una, cambia la otra y agrega el mismo caso de prueba en ambos lados.
