# Base de datos: sistema de ventas para ferias Aguamarina

> Estado: **borrador revisado** (15 dic 2026). Diego confirmó D2, D3, D4 y D6. Aún no se aplicó al proyecto Supabase `agm-ventas`.
> Migración: `supabase/migrations/20261215000000_esquema_inicial.sql`
> Pruebas: `supabase/tests/` (24 escenarios, todos pasan en PostgreSQL 16, con y sin los permisos automáticos de la API).

---

## 1. Resumen en una frase

Una **feria** tiene **días**; cada día es **una caja** (se abre con fondo, se vende, se cierra con cuadre). Cada feria tiene su propio **catálogo con precios** y, si aplica, sus **promociones**. Las **ventas** se registran por una única función del servidor que recalcula precios y promociones, exige que los pagos cuadren con el total y nunca permite editar ni borrar: solo **anular** con motivo.

---

## 2. Decisiones que cambian o precisan lo acordado

Estado: **confirmada** = Diego la aprobó; **propuesta** = no la objetó, pero sigue abierta a cambios.

| # | Antes (plan) | Ahora | Por qué |
|---|---|---|---|
| D1 (propuesta) | Catálogo por feria: código, nombre, precio | **Maestro de productos** (código + nombre) **+ catálogo por feria** (qué producto y a qué precio) | El código ya identifica el producto en Aguamarina y en PCGROUP. Con un maestro, renombrar un producto no exige tocar cada feria y se puede comparar ventas de un mismo código entre ferias. Para el admin se ve igual: “catálogo de esta feria”. |
| D2 (**confirmada**) | Si dos promos aplican al mismo producto, gana la que más descuenta | **No se permite**: al guardar, el sistema rechaza dos promos activas sobre el mismo producto el mismo día | La ambigüedad se resuelve una vez al configurar, no en cada venta. El vendedor y el cliente nunca ven un descuento “sorpresa”, y el cálculo en caja es trivial. |
| D3 (**confirmada**) | 2x1 por producto | **2x1 (NxM) mezclable** entre los productos de la promo; se paga el de mayor valor y salen gratis las unidades más baratas. También vale llevar dos del mismo producto. | Así funcionan sus ferias: “2x1 en pulseras” con una de oro y otra de plata. |
| D4 (**confirmada**) | Anulación con PIN de admin en la tablet | **Anula el admin desde su panel** (su celular o la tablet con su sesión), con motivo obligatorio | El vendedor no puede ver ventas, así que no puede elegir cuál anular. Un PIN de supervisor sería una segunda credencial que mantener. Errores antes de cobrar se corrigen en el carrito. |
| D5 (propuesta) | El admin “cierra la sesión de la tablet” a distancia | **Desactivar al vendedor corta el acceso al instante** (lo valida la BD en cada consulta). Al reactivarlo se le **cambia el PIN**, lo que invalida la sesión vieja | Es la vía más simple que no depende de detalles internos de Supabase Auth. |
| D6 (**confirmada**) | PIN corto | **PIN de 6 dígitos + bloqueo** tras 5 intentos fallidos (15 min) | Como la sesión no expira, se teclea muy pocas veces: 6 dígitos no cuesta velocidad y es 100 veces más difícil de adivinar que 4. |
| D7 (propuesta) | Cierre bloquea ventas | Además, el admin puede **reabrir** un día cerrado con motivo (queda en auditoría) | Si se descubre un error después del cierre, la alternativa sería no poder corregirlo nunca. |
| D8 (propuesta) | — | **Un solo día con caja abierta a la vez** en todo el sistema | Hay una tablet; así el vendedor no elige feria ni día. Si algún día van a dos ferias en paralelo, se quita una línea. |

---

## 3. Diagrama entidad-relación

```mermaid
erDiagram
    AUTH_USERS ||--|| PERFILES : "1 a 1"
    FERIAS ||--|{ FERIA_DIAS : "tiene"
    PRODUCTOS ||--o{ FERIA_PRODUCTOS : "se lleva a"
    FERIAS ||--o{ FERIA_PRODUCTOS : "catálogo"
    FERIAS ||--o{ PROMOCIONES : "opcional"
    PROMOCIONES ||--o{ PROMOCION_PRODUCTOS : "aplica a"
    FERIA_PRODUCTOS ||--o{ PROMOCION_PRODUCTOS : ""
    PROMOCIONES ||--o{ PROMOCION_DIAS : "solo estos días"
    FERIA_DIAS ||--o{ PROMOCION_DIAS : ""
    FERIA_DIAS ||--o{ VENTAS : "caja del día"
    PERFILES ||--o{ VENTAS : "vendió"
    VENTAS ||--|{ VENTA_LINEAS : "productos"
    FERIA_PRODUCTOS ||--o{ VENTA_LINEAS : ""
    PROMOCIONES ||--o{ VENTA_LINEAS : "descuento aplicado"
    VENTAS ||--|{ VENTA_PAGOS : "pagos"
    VENTAS ||--o| ANULACIONES : "anulada"
    PERFILES ||--o{ ANULACIONES : "anuló"

    PERFILES {
        uuid id PK
        text nombre
        rol_usuario rol "admin | vendedor"
        bool activo
    }
    FERIAS {
        uuid id PK
        text nombre
        text lugar
        date fecha_inicio
        date fecha_fin
    }
    FERIA_DIAS {
        uuid id PK
        uuid feria_id FK
        date fecha
        estado_dia estado "pendiente | abierto | cerrado"
        bigint fondo_caja_centavos "350000"
        bigint efectivo_esperado_centavos
        bigint efectivo_contado_centavos
        bigint diferencia_centavos "calculada"
    }
    PRODUCTOS {
        uuid id PK
        text codigo UK
        text nombre
    }
    FERIA_PRODUCTOS {
        uuid id PK
        uuid feria_id FK
        uuid producto_id FK
        bigint precio_centavos
        bool activo
    }
    PROMOCIONES {
        uuid id PK
        uuid feria_id FK
        text nombre
        tipo_promocion tipo "nxm | porcentaje | precio_especial"
        alcance_promocion alcance "productos | todo_catalogo"
        smallint lleva
        smallint paga
        numeric porcentaje
        bigint precio_especial_centavos
        bool activa
    }
    VENTAS {
        uuid id PK
        uuid feria_dia_id FK
        int numero "correlativo del día"
        uuid clave_idempotencia UK
        uuid vendedor_id FK
        bigint subtotal_centavos
        bigint descuento_centavos
        bigint total_centavos "calculado"
        timestamptz creado_en
    }
    VENTA_LINEAS {
        uuid id PK
        uuid venta_id FK
        text codigo "foto"
        text nombre "foto"
        bigint precio_unitario_centavos "foto"
        int cantidad
        uuid promocion_id FK
        text promocion_nombre "foto"
        bigint descuento_centavos
        bigint total_centavos "calculado"
    }
    VENTA_PAGOS {
        uuid id PK
        uuid venta_id FK
        metodo_pago metodo "efectivo | dolares | tarjeta | transferencia"
        bigint monto_centavos
        bigint efectivo_recibido_centavos
        bigint dolares_recibidos_centavos "US$"
        numeric tasa_dolar "foto"
        bigint cambio_centavos "calculado, en C$"
        text tarjeta_ultimos4
        text referencia
    }
    ANULACIONES {
        uuid venta_id PK
        text motivo
        uuid anulada_por FK
        timestamptz anulada_en
    }
```

También existen `auditoria` (historial de cambios, solo inserción) y `privado.intentos_pin` (bloqueo por intentos fallidos, solo servidor).

---

## 4. Tablas

### 4.1 Usuarios

**`perfiles`**: uno por usuario de Supabase Auth.

| Columna | Tipo | Regla |
|---|---|---|
| id | uuid | PK y FK a `auth.users`. No se puede borrar un usuario con historial: se desactiva. |
| nombre | text | 2 a 80 caracteres |
| rol | `admin` \| `vendedor` | |
| activo | bool | `false` corta el acceso al instante |

- Siempre debe quedar **al menos un admin activo** (trigger).
- El admin solo puede editar `nombre`, `rol` y `activo` (permiso por columna).

**Cómo inicia sesión cada rol** (lo implementa el servidor Next.js, la BD solo guarda el perfil):

- **Admin**: correo + contraseña de Supabase Auth, con recuperación por correo.
- **Vendedor**: en la tablet elige su nombre y escribe su PIN de 6 dígitos. El servidor calcula la contraseña real como `HMAC(secreto_del_servidor, id_usuario + PIN)` e inicia sesión con ella. El PIN **no se guarda en la base de datos**, y aunque alguien llame directo a Supabase con PINs adivinados, no sirve: le falta el secreto. Los intentos fallidos se cuentan en `privado.intentos_pin`; cada intento se reserva **antes** de probar el PIN (`pin_reservar_intento`), así que mandar muchos a la vez no se salta el límite de 5.
- La sesión del vendedor no expira por inactividad (es el comportamiento por defecto de Supabase: no activar “Inactivity timeout”).

### 4.2 Ferias y días

**`ferias`**: nombre, lugar, `fecha_inicio`, `fecha_fin` (máx. 30 días de duración).

**`feria_dias`**: **se crean solos** al guardar la feria, uno por fecha. Si cambias las fechas, se agregan o quitan días, excepto los que ya tuvieron caja o ventas (se rechaza).

Estados de un día:

```
pendiente --abrir_dia--> abierto --cerrar_dia--> cerrado
                            ^                       |
                            +------reabrir_dia------+  (con motivo, auditado)
```

Al cerrar se guardan: efectivo esperado (foto), efectivo contado y la diferencia, calculada por la BD. Los dólares se cuentan aparte: dólares esperados (foto), contados y su diferencia (`cerrar_dia(dia, efectivo_contado, notas, dolares_contados)`). Si los córdobas o los dólares no cuadran, `cerrar_dia` exige un motivo en `notas` (al menos 5 caracteres; migración `20261219000000_motivo_cierre`).

**Regalías** (migración `20261220000000_regalias`): un producto del catálogo puede tener precio 0. Se vende como cualquier otro, con su código y nombre, para que salga en la lista que se factura en PCGROUP. Una venta de solo regalías tiene total 0 y va sin pagos; si lleva algo con precio, `registrar_venta` sigue exigiendo pagos y las promociones no pueden dejarla en 0. Las regalías no entran en ninguna promoción (no cuentan para un NxM).

### 4.3 Catálogo

- **`productos`**: maestro. `codigo` único, en mayúsculas y sin espacios (ej. `01-0078`).
- **`feria_productos`**: qué productos lleva una feria y a qué precio. `activo = false` lo oculta en caja sin perder su historial.
- **Duplicar catálogo**: `duplicar_catalogo(feria_origen, feria_destino)` copia productos y precios; luego se edita lo que cambie.
- **Importar Excel**: lo hace la app (crea en el maestro los códigos nuevos y agrega las filas a `feria_productos`).

### 4.4 Promociones

Por defecto una feria **no tiene promociones**. Si las tiene:

| Tipo | Parámetros | Cálculo |
|---|---|---|
| `nxm` | `lleva`, `paga` (2x1 → 2 y 1; 3x2 → 3 y 2) | Junta las unidades de todos los productos de la promo en la venta, las ordena de mayor a menor precio, las agrupa de N en N y en cada grupo completo salen gratis las (N−M) más baratas. |
| `porcentaje` | `porcentaje` (0 a 100, sin incluir) | `round(precio × cantidad × % / 100)` por línea |
| `precio_especial` | `precio_especial_centavos` | `(precio − especial) × cantidad`. Solo con alcance `productos`. |

Ejemplo 2x1 mezclable: oro C$900 ×2 + plata C$700 ×2 → orden 900, 900, 700, 700 → grupos (900, 900) y (700, 700) → gratis una de 900 y una de 700 → paga C$1,600.

- **Alcance**: productos marcados (`promocion_productos`) o todo el catálogo.
- **Días**: si `promocion_dias` está vacía, aplica todos los días; si no, solo esos días.
- **No-solape** (D2): un producto no puede tener dos promos activas el mismo día. Se valida al guardar.
- **Copiar promos** de otra feria: `copiar_promociones(origen, destino)`. Empareja productos por código; los días no se copian.
- **Guardar desde el panel**: `guardar_promocion(...)` crea o edita la promo con sus productos y días en una sola transacción (migración `20261217000000_panel_admin`). Si la regla de no-solape la rechaza, no queda nada a medias. Solo admin.
- **Una promo ya usada en ventas** no puede cambiar sus reglas (tipo, N, M, %, precio). Se puede renombrar o desactivar; para otras reglas se crea una nueva.
- **Extensible**: un tipo nuevo (p. ej. “compra X y lleva Y gratis”) es un valor más en el enum, sus columnas y una rama más en el cálculo, sin tocar ventas.

### 4.5 Ventas

**`ventas`**: encabezado. `numero` es correlativo por día (#1, #2…) para hablar de “la venta 23”. `total = subtotal − descuento` lo calcula la BD.

**`venta_lineas`**: un renglón por producto (si se vende el mismo producto dos veces, se suma la cantidad). Guarda una **foto** de código, nombre, precio y promoción: si mañana se edita el catálogo, la venta de hoy no cambia.

**`venta_pagos`**: uno o varios por venta.

| Método | Obligatorio | Validación |
|---|---|---|
| efectivo | `efectivo_recibido_centavos` | ≥ monto. `cambio = recibido − monto` (calculado). Máx. uno por venta. |
| dolares | `dolares_recibidos_centavos` (US$), `tasa_dolar` | La tasa la pone el servidor desde `ajustes` y queda como foto en el pago. `round(US$ × tasa) ≥ monto`. El cambio se da **siempre en córdobas**: `cambio = round(US$ × tasa) − monto`. Máx. uno por venta. |
| tarjeta | `tarjeta_ultimos4` | exactamente 4 dígitos |
| transferencia | `referencia` | 3 a 60 caracteres |

`monto_centavos` es lo que el pago abona a la venta. Ejemplo pulsera 2x1 “mitad y mitad”: total C$900 → tarjeta C$450 + efectivo C$450 (recibe C$500, cambio C$50). Ejemplo en dólares a 36.62: total C$990 → el cliente da US$30 (= C$1,098.60), cambio C$108.60.

**`ajustes`**: una sola fila con `tasa_dolar` (córdobas por dólar, inicial 36.62). La leen todos los usuarios activos (calculadora y cobro); solo la admin la cambia. Si la tasa cambia mientras se cobra, `registrar_venta` rechaza con `hint = TASA_DISTINTA`.

**`anulaciones`**: anular = insertar una fila con motivo (5 a 300 caracteres) y quién anuló. Solo admin y solo con el día abierto.

**Garantías de integridad**, todas probadas:

- La suma de pagos **debe igualar** el total, y la suma de líneas el subtotal y descuento (se comprueba al confirmar la transacción).
- Ventas, líneas, pagos, anulaciones y auditoría **no se pueden editar ni borrar**, ni siquiera con la llave de servicio (trigger).
- Llaves foráneas compuestas garantizan que una línea solo use productos **de la misma feria** que la venta, y lo mismo para promos y días.

### 4.6 Dinero

Todo en **centavos enteros** (`bigint`): C$950.50 se guarda como `95050`. La app convierte solo al mostrar. Postgres y TypeScript hacen sumas exactas con enteros; el redondeo solo ocurre en el % de descuento, al centavo.

---

## 5. Cómo se registra una venta

La tablet nunca escribe en las tablas. Llama a una sola función:

```ts
supabase.rpc('registrar_venta', {
  p_feria_dia_id: diaAbierto.id,
  p_clave: carrito.id,              // uuid generado al abrir el carrito
  p_lineas: [{ feria_producto_id, cantidad }],
  p_pagos: [{ metodo: 'efectivo', monto_centavos, efectivo_recibido_centavos }, ...],
  p_total_esperado: totalCalculadoEnTablet,
})
// => { venta_id, numero, subtotal_centavos, descuento_centavos, total_centavos, cambio_centavos, repetida }
```

Qué hace, en una sola transacción:

1. Verifica que el usuario esté activo.
2. **Bloquea el día** (así no se cruza con un cierre ni dos ventas toman el mismo número).
3. Si ya existe una venta con esa `p_clave`, la devuelve (**idempotencia**: si se corta el internet justo después de cobrar y la tablet reintenta, no se duplica).
4. Lee precios y promociones **del servidor**, no de la tablet, y recalcula todo.
5. Si su total ≠ `p_total_esperado`, rechaza con `TOTAL_DISTINTO` (alguien cambió un precio o una promo; la tablet recarga el catálogo y muestra el nuevo total antes de cobrar).
6. Valida pagos, asigna número e inserta todo.

La tablet calcula el total y el cambio al instante con la misma lógica en TypeScript para que la pantalla responda sin esperar a la red. Las pruebas de ambos lados deben usar los mismos casos para que nunca difieran.

---

## 6. Seguridad por rol (RLS)

| Recurso | Anónimo | Vendedor | Admin |
|---|---|---|---|
| perfiles | — | solo el suyo | ver y editar todos |
| ferias, días | — | solo la feria y el día **con caja abierta** | todo |
| catálogo y promos | — | solo los activos de la feria en curso | todo |
| ventas, líneas, pagos, anulaciones | — | **nada** (ni las suyas) | solo lectura |
| reportes (vistas) | — | nada | todo |
| auditoría | — | nada | solo lectura |
| `registrar_venta` | — | sí | sí |
| abrir, cerrar y reabrir día; anular | — | — | sí |
| duplicar catálogo; copiar promos | — | — | sí |

Detalles:

- Las funciones de negocio son `security definer` y validan el rol adentro; el navegador no tiene permiso de `insert`, `update` ni `delete` sobre ventas ni días.
- Las vistas usan `security_invoker`, así que heredan el RLS: un vendedor que consulte `v_resumen_dia` recibe cero filas.
- Cuando el vendedor cobra, la respuesta de `registrar_venta` le da el número, el total y el cambio de **esa** venta, y nada más.

**Permisos (GRANT) explícitos.** El proyecto se creó con *Grant API access automatically* desmarcado y *Enable RLS automatically* marcado. La migración no depende de esa opción: primero quita todos los permisos de `anon`, `authenticated` y `service_role` en `public`, y luego concede solo esto:

| Rol | Permisos |
|---|---|
| `anon` | ninguno |
| `authenticated` | `select` en tablas y vistas; `insert/update/delete` en ferias, productos, catálogo y promociones; `update` de `nombre`, `rol` y `activo` en perfiles; `execute` en las RPC. El RLS decide qué filas pasan. |
| `service_role` | `select/insert/update/delete` en `public` y en `privado.intentos_pin`. Solo lo usa el servidor. Las ventas siguen protegidas por los triggers de inmutabilidad. |

También quita el `execute` que Postgres da por defecto a `PUBLIC` sobre las funciones, para que ninguna RPC quede llamable por error.

**Regla para migraciones futuras:** cada tabla, vista o función nueva debe traer su `grant` explícito y su RLS; si falta, la API responde `42501 permission denied`.

---

## 7. Reportes (vistas)

| Vista | Para qué |
|---|---|
| `v_ventas` | Pantalla “Ventas del día”: cada venta con estado (válida o anulada), motivo, vendedor y hora. Los pagos se cargan de `venta_pagos`. |
| `v_resumen_dia` | Totales por día: ventas válidas y anuladas, subtotal, descuentos, total, efectivo, tarjeta, transferencia, fondo, **efectivo esperado**, contado y **diferencia**. |
| `v_facturacion_dia` | Lista para facturar: por día, cada código con cantidad, precio, descuento y total, sin ventas anuladas. **Base del exportable a PCGROUP.** |
| `v_descuentos_promocion` | Cuánto se descontó por cada promoción en el día. |

Efectivo esperado (C$) = fondo (C$3,500) + suma de **montos** pagados en efectivo − cambio dado en pagos con dólares, de ventas no anuladas. Se usa el monto, no lo recibido, porque el cambio ya salió de la caja.

Dólares esperados (US$) = suma de lo recibido en dólares. `v_resumen_dia` agrega `dolares_centavos` (lo que cubrieron en C$), `dolares_recibidos_centavos`, `dolares_contados_centavos` y `diferencia_dolares_centavos`.

Para un reporte de toda la feria (2 días), se suman las filas de sus días.

---

## 8. Auditoría

`auditoria` guarda, para perfiles, ferias, días, catálogo, promociones y anulaciones: quién, cuándo, qué tabla, qué acción y la fila antes/después en JSON. La reapertura de un día guarda además el motivo. Las ventas no se auditan fila por fila porque ya son inmutables.

---

## 9. Pendientes y preguntas

1. **D1, D5, D7 y D8** siguen como propuestas (sección 2). Si no hay objeción, se quedan así.
2. **¿Hay otro tipo de promo?** (por ejemplo, “compra X y lleva Y gratis” con productos distintos). El modelo lo admite, pero no está implementado.
3. **Archivo de ejemplo de PCGROUP**: sin él no se define el exportable. `v_facturacion_dia` ya tiene los datos; falta saber columnas, formato (CSV o Excel) y cómo maneja los descuentos.
4. **Zona horaria**: todo se guarda en UTC y se muestra en `America/Managua` (UTC−6, sin horario de verano).
5. **A verificar al implementar en Supabase real** (no lo pude probar aquí): que crear vendedores con correos internos (p. ej. `vendedor-<id>@...`) no choque con las validaciones de correo de Supabase Auth, y que cambiar la contraseña desde la API de admin cierre las sesiones abiertas, como indica su documentación.

---

## 10. Cómo probar

Requiere PostgreSQL 15+ local (se probó en 16 y 18). Las pruebas simulan lo mínimo de Supabase (`auth.uid()`, roles `anon`, `authenticated`, `service_role`):

```bash
PGHOST=localhost PGPORT=5432 supabase/tests/run.sh
# todo dos veces: sin y con permisos automáticos
# TODAS LAS PRUEBAS OK ... OK reabrir sin notas
```

`run.sh` crea una base nueva para cada archivo. `01_escenarios.sql` (24 escenarios) corre solo con el esquema inicial; cada `0[2-9]_*.sql` corre con **todas** las migraciones:

- `02_endurecimiento.sql`
- `03_panel_admin.sql` (`guardar_promocion`)
- `04_motivo_cierre.sql` (motivo obligatorio al cerrar sin cuadrar)
- `05_regalias.sql` (productos y ventas a precio 0)
- `06_promociones_dias.sql` (mover fechas sin dejar una promo sin días; dos promos de todo el catálogo el mismo día)
- `07_reabrir_sin_notas.sql` (reabrir borra las notas del cierre, que quedan en la auditoría)

Un archivo nuevo con ese patrón entra solo. El script fija `PGCLIENTENCODING=UTF8` para que en Windows los acentos de los mensajes coincidan.

Con la CLI de Supabase (`supabase start` + `supabase db reset`) la migración se aplica sobre el Supabase real local; ahí no hace falta el archivo `00_stub_supabase.sql`.
