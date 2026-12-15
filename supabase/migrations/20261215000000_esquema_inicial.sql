-- =============================================================================
-- Sistema de ventas para ferias Aguamarina: esquema inicial (BORRADOR)
-- Ver docs/database.md para el porqué de cada decisión.
--
-- Convenciones
--   * Dinero en centavos enteros (bigint). C$950.50 = 95050.
--   * Fechas y horas en timestamptz; se muestran en America/Managua.
--   * Las ventas, sus líneas y pagos son inmutables: se corrigen anulando.
--   * Los clientes (navegador) solo escriben ventas a través de funciones RPC.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Tipos
-- -----------------------------------------------------------------------------
create type public.rol_usuario       as enum ('admin', 'vendedor');
create type public.estado_dia        as enum ('pendiente', 'abierto', 'cerrado');
create type public.metodo_pago       as enum ('efectivo', 'tarjeta', 'transferencia');
create type public.tipo_promocion    as enum ('nxm', 'porcentaje', 'precio_especial');
create type public.alcance_promocion as enum ('productos', 'todo_catalogo');

-- Esquema privado: no lo expone la API de Supabase (PostgREST).
create schema if not exists privado;
revoke all on schema privado from public;

-- -----------------------------------------------------------------------------
-- 1. Usuarios
-- -----------------------------------------------------------------------------
-- Cada perfil es un usuario de Supabase Auth.
--   admin    -> correo + contraseña (recuperación por correo).
--   vendedor -> PIN. El servidor deriva la contraseña real con
--               HMAC(secreto_servidor, id || PIN); el PIN no se guarda en la BD.
create table public.perfiles (
  id             uuid primary key references auth.users (id) on delete restrict,
  nombre         text not null check (char_length(btrim(nombre)) between 2 and 80),
  rol            public.rol_usuario not null,
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Bloqueo por intentos fallidos de PIN. Solo lo usa el servidor (service_role).
create table privado.intentos_pin (
  perfil_id       uuid primary key references public.perfiles (id) on delete cascade,
  fallidos        smallint not null default 0 check (fallidos >= 0),
  bloqueado_hasta timestamptz
);

-- -----------------------------------------------------------------------------
-- 2. Ferias y días
-- -----------------------------------------------------------------------------
create table public.ferias (
  id             uuid primary key default gen_random_uuid(),
  nombre         text not null check (char_length(btrim(nombre)) between 3 and 120),
  lugar          text check (lugar is null or char_length(lugar) <= 200),
  fecha_inicio   date not null,
  fecha_fin      date not null,
  notas          text,
  creado_por     uuid references public.perfiles (id) default auth.uid(),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint fechas_en_orden check (fecha_fin >= fecha_inicio),
  constraint duracion_maxima check (fecha_fin - fecha_inicio <= 30)
);

-- Un registro por cada fecha de la feria (se crean solos, ver trigger).
-- El cierre de caja vive aquí: un día = una caja.
create table public.feria_dias (
  id                         uuid primary key default gen_random_uuid(),
  feria_id                   uuid not null references public.ferias (id) on delete cascade,
  fecha                      date not null,
  estado                     public.estado_dia not null default 'pendiente',
  fondo_caja_centavos        bigint not null default 350000 check (fondo_caja_centavos >= 0),
  abierto_en                 timestamptz,
  abierto_por                uuid references public.perfiles (id),
  cerrado_en                 timestamptz,
  cerrado_por                uuid references public.perfiles (id),
  efectivo_esperado_centavos bigint,           -- foto al momento del cierre
  efectivo_contado_centavos  bigint check (efectivo_contado_centavos >= 0),
  diferencia_centavos        bigint generated always as
                               (efectivo_contado_centavos - efectivo_esperado_centavos) stored,
  notas_cierre               text,
  unique (feria_id, fecha),
  unique (id, feria_id),                       -- destino de FKs compuestas
  constraint apertura_coherente check (
    (estado = 'pendiente') = (abierto_en is null)
  ),
  constraint cierre_coherente check (
    (estado = 'cerrado') = (cerrado_en is not null)
    and (estado = 'cerrado') = (efectivo_contado_centavos is not null)
    and (estado = 'cerrado') = (efectivo_esperado_centavos is not null)
  )
);

-- Una sola tablet => como máximo un día abierto en todo el sistema.
create unique index un_solo_dia_abierto on public.feria_dias ((true)) where estado = 'abierto';

-- -----------------------------------------------------------------------------
-- 3. Catálogo
-- -----------------------------------------------------------------------------
-- Maestro: el código es la identidad del producto en Aguamarina (y en PCGROUP).
create table public.productos (
  id             uuid primary key default gen_random_uuid(),
  codigo         text not null unique
                   check (codigo = upper(btrim(codigo)) and codigo ~ '^\S{1,40}$'),
  nombre         text not null check (char_length(btrim(nombre)) between 2 and 160),
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- Catálogo de cada feria: qué se lleva y a qué precio.
create table public.feria_productos (
  id              uuid primary key default gen_random_uuid(),
  feria_id        uuid not null references public.ferias (id) on delete cascade,
  producto_id     uuid not null references public.productos (id) on delete restrict,
  precio_centavos bigint not null check (precio_centavos > 0),
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (feria_id, producto_id),
  unique (id, feria_id)
);

-- -----------------------------------------------------------------------------
-- 4. Promociones (opcionales por feria)
-- -----------------------------------------------------------------------------
-- nxm             lleva N, paga M. Las unidades se juntan entre todos los
--                 productos de la promo y salen gratis las más baratas.
-- porcentaje      % de descuento sobre la línea.
-- precio_especial precio fijo por unidad (solo con alcance 'productos').
-- Regla: un producto tiene como máximo UNA promo activa por día (se valida al
-- guardar, no al vender), así nunca hay que "elegir la mejor" en caja.
create table public.promociones (
  id                       uuid primary key default gen_random_uuid(),
  feria_id                 uuid not null references public.ferias (id) on delete cascade,
  nombre                   text not null check (char_length(btrim(nombre)) between 2 and 80),
  tipo                     public.tipo_promocion not null,
  alcance                  public.alcance_promocion not null default 'productos',
  lleva                    smallint,
  paga                     smallint,
  porcentaje               numeric(5, 2),
  precio_especial_centavos bigint,
  activa                   boolean not null default true,
  creado_en                timestamptz not null default now(),
  actualizado_en           timestamptz not null default now(),
  unique (id, feria_id),
  constraint parametros_segun_tipo check (
    (tipo = 'nxm' and lleva between 2 and 20 and paga between 1 and lleva - 1
       and porcentaje is null and precio_especial_centavos is null)
    or (tipo = 'porcentaje' and porcentaje > 0 and porcentaje < 100
       and lleva is null and paga is null and precio_especial_centavos is null)
    or (tipo = 'precio_especial' and precio_especial_centavos > 0 and alcance = 'productos'
       and lleva is null and paga is null and porcentaje is null)
  )
);

-- Productos a los que aplica (solo si alcance = 'productos').
create table public.promocion_productos (
  promocion_id      uuid not null,
  feria_producto_id uuid not null,
  feria_id          uuid not null,
  primary key (promocion_id, feria_producto_id),
  foreign key (promocion_id, feria_id) references public.promociones (id, feria_id) on delete cascade,
  foreign key (feria_producto_id, feria_id) references public.feria_productos (id, feria_id) on delete cascade
);

-- Días en que aplica. Sin filas = todos los días de la feria.
create table public.promocion_dias (
  promocion_id uuid not null,
  feria_dia_id uuid not null,
  feria_id     uuid not null,
  primary key (promocion_id, feria_dia_id),
  foreign key (promocion_id, feria_id) references public.promociones (id, feria_id) on delete cascade,
  foreign key (feria_dia_id, feria_id) references public.feria_dias (id, feria_id) on delete cascade
);

-- -----------------------------------------------------------------------------
-- 5. Ventas (inmutables)
-- -----------------------------------------------------------------------------
create table public.ventas (
  id                 uuid primary key default gen_random_uuid(),
  feria_id           uuid not null,
  feria_dia_id       uuid not null,
  numero             integer not null check (numero > 0),   -- correlativo del día: #1, #2...
  clave_idempotencia uuid not null unique,                  -- la genera la tablet por carrito
  vendedor_id        uuid not null references public.perfiles (id),
  subtotal_centavos  bigint not null check (subtotal_centavos > 0),
  descuento_centavos bigint not null default 0 check (descuento_centavos >= 0),
  total_centavos     bigint generated always as (subtotal_centavos - descuento_centavos) stored,
  creado_en          timestamptz not null default now(),
  foreign key (feria_dia_id, feria_id) references public.feria_dias (id, feria_id),
  unique (feria_dia_id, numero),
  unique (id, feria_id),
  constraint total_positivo check (descuento_centavos < subtotal_centavos)
);
create index ventas_dia_idx on public.ventas (feria_dia_id, creado_en);

create table public.venta_lineas (
  id                       uuid primary key default gen_random_uuid(),
  venta_id                 uuid not null,
  feria_id                 uuid not null,
  feria_producto_id        uuid not null,
  -- Foto del producto al momento de vender (no cambia si luego se edita).
  codigo                   text not null,
  nombre                   text not null,
  precio_unitario_centavos bigint not null check (precio_unitario_centavos > 0),
  cantidad                 integer not null check (cantidad between 1 and 999),
  subtotal_centavos        bigint generated always as (precio_unitario_centavos * cantidad) stored,
  promocion_id             uuid references public.promociones (id) on delete restrict,
  promocion_nombre         text,
  descuento_centavos       bigint not null default 0 check (descuento_centavos >= 0),
  total_centavos           bigint generated always as
                             (precio_unitario_centavos * cantidad - descuento_centavos) stored,
  foreign key (venta_id, feria_id) references public.ventas (id, feria_id),
  foreign key (feria_producto_id, feria_id) references public.feria_productos (id, feria_id),
  unique (venta_id, feria_producto_id),
  constraint descuento_maximo check (descuento_centavos <= precio_unitario_centavos * cantidad),
  constraint promo_coherente check (
    (promocion_id is null) = (promocion_nombre is null)
    and (promocion_id is not null or descuento_centavos = 0)
  )
);
create index venta_lineas_promo_idx on public.venta_lineas (promocion_id) where promocion_id is not null;

create table public.venta_pagos (
  id                         uuid primary key default gen_random_uuid(),
  venta_id                   uuid not null references public.ventas (id),
  metodo                     public.metodo_pago not null,
  monto_centavos             bigint not null check (monto_centavos > 0),  -- lo que se abona a la venta
  efectivo_recibido_centavos bigint,
  cambio_centavos            bigint generated always as (efectivo_recibido_centavos - monto_centavos) stored,
  tarjeta_ultimos4           text,
  referencia                 text,
  constraint datos_segun_metodo check (
    (metodo = 'efectivo') = (efectivo_recibido_centavos is not null)
    and (metodo = 'tarjeta') = (tarjeta_ultimos4 is not null)
    and (metodo = 'transferencia') = (referencia is not null)
  ),
  constraint efectivo_suficiente check (efectivo_recibido_centavos >= monto_centavos),
  constraint ultimos4_validos    check (tarjeta_ultimos4 ~ '^[0-9]{4}$'),
  constraint referencia_valida   check (char_length(btrim(referencia)) between 3 and 60)
);
create index venta_pagos_venta_idx on public.venta_pagos (venta_id);
-- Un solo pago en efectivo por venta (el cambio se calcula sobre ese).
create unique index un_efectivo_por_venta on public.venta_pagos (venta_id) where metodo = 'efectivo';

-- Anular = agregar una fila aquí. La venta nunca se modifica ni se borra.
create table public.anulaciones (
  venta_id    uuid primary key references public.ventas (id),
  motivo      text not null check (char_length(btrim(motivo)) between 5 and 300),
  anulada_por uuid not null references public.perfiles (id),
  anulada_en  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. Auditoría (solo se agrega, nunca se edita)
-- -----------------------------------------------------------------------------
create table public.auditoria (
  id          bigint generated always as identity primary key,
  ocurrido_en timestamptz not null default now(),
  actor_id    uuid,                 -- auth.uid(); null si fue el servidor
  tabla       text not null,
  accion      text not null,        -- INSERT / UPDATE / DELETE / evento de negocio
  registro_id text,
  antes       jsonb,
  despues     jsonb
);
create index auditoria_tabla_idx on public.auditoria (tabla, registro_id, ocurrido_en desc);

-- =============================================================================
-- 7. Funciones auxiliares
-- =============================================================================
-- Rol del usuario que llama, o null si no tiene perfil activo.
-- Desactivar un perfil le quita el acceso al instante, aunque su sesión siga viva.
create function public.rol_actual()
returns public.rol_usuario
language sql stable security definer set search_path = ''
as $$
  select p.rol from public.perfiles p where p.id = auth.uid() and p.activo
$$;

create function public.es_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.rol_actual() = 'admin', false) $$;

create function public.es_usuario_activo()
returns boolean
language sql stable security definer set search_path = ''
as $$ select public.rol_actual() is not null $$;

-- ¿Tiene la feria un día abierto ahora? (lo que el vendedor puede ver)
create function public.feria_en_curso(p_feria_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.feria_dias d where d.feria_id = p_feria_id and d.estado = 'abierto')
$$;

-- =============================================================================
-- 8. Triggers
-- =============================================================================
create function privado.tocar_actualizado_en()
returns trigger language plpgsql set search_path = ''
as $$ begin new.actualizado_en := now(); return new; end $$;

create trigger t_perfiles_actualizado        before update on public.perfiles        for each row execute function privado.tocar_actualizado_en();
create trigger t_ferias_actualizado          before update on public.ferias          for each row execute function privado.tocar_actualizado_en();
create trigger t_productos_actualizado       before update on public.productos       for each row execute function privado.tocar_actualizado_en();
create trigger t_feria_productos_actualizado before update on public.feria_productos for each row execute function privado.tocar_actualizado_en();
create trigger t_promociones_actualizado     before update on public.promociones     for each row execute function privado.tocar_actualizado_en();

-- 8.1 Inmutabilidad de ventas y auditoría (aplica incluso a service_role).
create function privado.prohibir_cambios()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'La tabla % es de solo inserción: no se puede % registros', tg_table_name, lower(tg_op)
    using errcode = 'P0001';
end $$;

create trigger t_ventas_inmutable       before update or delete on public.ventas       for each row execute function privado.prohibir_cambios();
create trigger t_venta_lineas_inmutable before update or delete on public.venta_lineas for each row execute function privado.prohibir_cambios();
create trigger t_venta_pagos_inmutable  before update or delete on public.venta_pagos  for each row execute function privado.prohibir_cambios();
create trigger t_anulaciones_inmutable  before update or delete on public.anulaciones  for each row execute function privado.prohibir_cambios();
create trigger t_auditoria_inmutable    before update or delete on public.auditoria    for each row execute function privado.prohibir_cambios();

-- 8.2 Cuadre interno de cada venta, comprobado al final de la transacción:
--     líneas = subtotal/descuento de la venta, y pagos = total.
create function privado.validar_cuadre_venta()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v public.ventas%rowtype;
  s_sub bigint; s_desc bigint; s_pag bigint;
begin
  select * into v from public.ventas
  where id = coalesce(to_jsonb(new) ->> 'venta_id', to_jsonb(new) ->> 'id')::uuid;
  select coalesce(sum(subtotal_centavos), 0), coalesce(sum(descuento_centavos), 0)
    into s_sub, s_desc from public.venta_lineas where venta_id = v.id;
  select coalesce(sum(monto_centavos), 0) into s_pag from public.venta_pagos where venta_id = v.id;

  if s_sub <> v.subtotal_centavos or s_desc <> v.descuento_centavos then
    raise exception 'Venta %: las líneas no cuadran con el encabezado', v.id;
  end if;
  if s_pag <> v.total_centavos then
    raise exception 'Venta %: los pagos (%) no igualan el total (%)', v.id, s_pag, v.total_centavos;
  end if;
  return null;
end $$;

-- Se revisa al insertar la venta y también si alguien agrega líneas o pagos después.
create constraint trigger t_ventas_cuadre after insert on public.ventas
  deferrable initially deferred for each row execute function privado.validar_cuadre_venta();
create constraint trigger t_venta_lineas_cuadre after insert on public.venta_lineas
  deferrable initially deferred for each row execute function privado.validar_cuadre_venta();
create constraint trigger t_venta_pagos_cuadre after insert on public.venta_pagos
  deferrable initially deferred for each row execute function privado.validar_cuadre_venta();

-- 8.3 Los días de la feria se crean/ajustan solos según sus fechas.
create function privado.sincronizar_dias_feria()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.feria_dias d
    where d.feria_id = new.id
      and (d.fecha < new.fecha_inicio or d.fecha > new.fecha_fin)
      and (d.estado <> 'pendiente' or exists (select 1 from public.ventas v where v.feria_dia_id = d.id))
  ) then
    raise exception 'No se pueden quitar fechas de la feria que ya tuvieron caja abierta o ventas';
  end if;

  delete from public.feria_dias d
  where d.feria_id = new.id and (d.fecha < new.fecha_inicio or d.fecha > new.fecha_fin);

  insert into public.feria_dias (feria_id, fecha)
  select new.id, g::date from generate_series(new.fecha_inicio, new.fecha_fin, interval '1 day') g
  on conflict (feria_id, fecha) do nothing;
  return null;
end $$;

create trigger t_ferias_dias
  after insert or update of fecha_inicio, fecha_fin on public.ferias
  for each row execute function privado.sincronizar_dias_feria();

-- 8.4 Siempre debe quedar al menos un admin activo.
create function privado.proteger_ultimo_admin()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.perfiles where rol = 'admin' and activo) then
    raise exception 'Debe quedar al menos un administrador activo';
  end if;
  return null;
end $$;

create constraint trigger t_perfiles_ultimo_admin
  after update or delete on public.perfiles
  deferrable initially deferred
  for each row execute function privado.proteger_ultimo_admin();

-- 8.5 Promociones: un producto no puede tener dos promos activas el mismo día.
create function privado.validar_promociones_feria(p_feria_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  conflicto record;
begin
  with aplica_dia as (
    select p.id as promo_id, d.id as dia_id, d.fecha
    from public.promociones p
    join public.feria_dias d on d.feria_id = p.feria_id
    where p.feria_id = p_feria_id and p.activa
      and (not exists (select 1 from public.promocion_dias x where x.promocion_id = p.id)
           or exists (select 1 from public.promocion_dias x where x.promocion_id = p.id and x.feria_dia_id = d.id))
  ), aplica_producto as (
    select p.id as promo_id, fp.id as fp_id, pr.codigo
    from public.promociones p
    join public.feria_productos fp on fp.feria_id = p.feria_id
    join public.productos pr on pr.id = fp.producto_id
    where p.feria_id = p_feria_id and p.activa
      and (p.alcance = 'todo_catalogo'
           or exists (select 1 from public.promocion_productos x
                      where x.promocion_id = p.id and x.feria_producto_id = fp.id))
  )
  select ap.codigo, ad.fecha into conflicto
  from aplica_dia ad join aplica_producto ap using (promo_id)
  group by ap.codigo, ad.fecha
  having count(*) > 1
  limit 1;

  if found then
    raise exception 'El producto % tendría dos promociones activas el %. Desactiva una o limita sus días.',
      conflicto.codigo, conflicto.fecha
      using errcode = 'P0001';
  end if;
end $$;

create function privado.t_validar_promociones()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform privado.validar_promociones_feria(
    case when tg_op = 'DELETE' then old.feria_id else new.feria_id end);
  return null;
end $$;

create constraint trigger t_promociones_solapes after insert or update on public.promociones
  deferrable initially deferred for each row execute function privado.t_validar_promociones();
create constraint trigger t_promocion_productos_solapes after insert or update on public.promocion_productos
  deferrable initially deferred for each row execute function privado.t_validar_promociones();
create constraint trigger t_promocion_dias_solapes after insert or update on public.promocion_dias
  deferrable initially deferred for each row execute function privado.t_validar_promociones();

-- 8.6 Una promo ya usada en ventas no cambia sus reglas (se puede desactivar o
--     renombrar; para otras reglas se crea una nueva).
create function privado.congelar_promocion_usada()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (new.tipo, new.alcance, new.lleva, new.paga, new.porcentaje, new.precio_especial_centavos, new.feria_id)
     is distinct from
     (old.tipo, old.alcance, old.lleva, old.paga, old.porcentaje, old.precio_especial_centavos, old.feria_id)
     and exists (select 1 from public.venta_lineas l where l.promocion_id = old.id)
  then
    raise exception 'La promoción "%" ya se usó en ventas: desactívala y crea una nueva', old.nombre;
  end if;
  return new;
end $$;

create trigger t_promociones_congelar before update on public.promociones
  for each row execute function privado.congelar_promocion_usada();

-- 8.7 Auditoría genérica.
create function privado.auditar()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  fila jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.auditoria (actor_id, tabla, accion, registro_id, antes, despues)
  values (
    auth.uid(), tg_table_name, tg_op,
    coalesce(fila ->> 'id', fila ->> 'venta_id', fila ->> 'promocion_id'),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

create trigger t_auditar after insert or update or delete on public.perfiles            for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.ferias              for each row execute function privado.auditar();
create trigger t_auditar after update on public.feria_dias                              for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.productos           for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.feria_productos     for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.promociones         for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.promocion_productos for each row execute function privado.auditar();
create trigger t_auditar after insert or update or delete on public.promocion_dias      for each row execute function privado.auditar();
create trigger t_auditar after insert on public.anulaciones                             for each row execute function privado.auditar();

-- =============================================================================
-- 9. Funciones de negocio (RPC). Son la ÚNICA vía para escribir ventas y cajas.
-- =============================================================================

-- 9.1 Registrar una venta.
--   p_lineas: [{"feria_producto_id": uuid, "cantidad": int}, ...]
--   p_pagos:  [{"metodo": "efectivo", "monto_centavos": 45000, "efectivo_recibido_centavos": 50000},
--              {"metodo": "tarjeta", "monto_centavos": 45000, "tarjeta_ultimos4": "1234"},
--              {"metodo": "transferencia", "monto_centavos": 1000, "referencia": "ABC123"}]
--   p_total_esperado: total que calculó la tablet. Si el servidor calcula otro
--   (cambió un precio o una promo), se rechaza para no cobrar algo distinto.
--   Es idempotente: reintentar con la misma p_clave devuelve la misma venta.
create function public.registrar_venta(
  p_feria_dia_id   uuid,
  p_clave          uuid,
  p_lineas         jsonb,
  p_pagos          jsonb,
  p_total_esperado bigint
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia       public.feria_dias%rowtype;
  v_existente public.ventas%rowtype;
  v_venta_id  uuid;
  v_numero    integer;
  v_subtotal  bigint;
  v_descuento bigint;
  v_total     bigint;
  v_pagado    bigint;
  v_cambio    bigint;
begin
  if not public.es_usuario_activo() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;

  -- Bloquea el día: serializa ventas y evita vender mientras se cierra.
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'abierto' then
    raise exception 'El día no está abierto para ventas' using errcode = 'P0001';
  end if;

  -- Idempotencia (después del bloqueo, para que dos reintentos no choquen).
  select * into v_existente from public.ventas where clave_idempotencia = p_clave;
  if found then
    return jsonb_build_object(
      'venta_id', v_existente.id, 'numero', v_existente.numero,
      'total_centavos', v_existente.total_centavos,
      'cambio_centavos', (select cambio_centavos from public.venta_pagos
                          where venta_id = v_existente.id and metodo = 'efectivo'),
      'repetida', true);
  end if;

  if jsonb_typeof(p_lineas) is distinct from 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'La venta no tiene productos' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_pagos) is distinct from 'array' or jsonb_array_length(p_pagos) = 0 then
    raise exception 'La venta no tiene pagos' using errcode = 'P0001';
  end if;

  if to_regclass('pg_temp._carrito') is not null then
    drop table pg_temp._carrito;
  end if;
  create temp table _carrito on commit drop as
  select
    fp.id                    as feria_producto_id,
    pr.codigo,
    pr.nombre,
    fp.precio_centavos       as precio,
    l.cantidad,
    promo.id                 as promocion_id,
    promo.nombre             as promocion_nombre,
    promo.tipo,
    promo.lleva,
    promo.paga,
    promo.porcentaje,
    promo.precio_especial_centavos,
    0::bigint                as descuento
  from jsonb_to_recordset(p_lineas) as l(feria_producto_id uuid, cantidad integer)
  left join public.feria_productos fp
         on fp.id = l.feria_producto_id and fp.feria_id = v_dia.feria_id and fp.activo
  left join public.productos pr on pr.id = fp.producto_id
  left join lateral (
    -- Por la regla de no-solape hay como máximo una promo aplicable.
    select p.* from public.promociones p
    where p.feria_id = v_dia.feria_id and p.activa
      and (p.alcance = 'todo_catalogo'
           or exists (select 1 from public.promocion_productos x
                      where x.promocion_id = p.id and x.feria_producto_id = fp.id))
      and (not exists (select 1 from public.promocion_dias x where x.promocion_id = p.id)
           or exists (select 1 from public.promocion_dias x
                      where x.promocion_id = p.id and x.feria_dia_id = v_dia.id))
    limit 1
  ) promo on true;

  if exists (select 1 from _carrito where feria_producto_id is null) then
    raise exception 'Hay productos que no pertenecen al catálogo activo de esta feria' using errcode = 'P0001';
  end if;
  if exists (select 1 from _carrito where cantidad is null or cantidad not between 1 and 999) then
    raise exception 'Cantidad inválida' using errcode = 'P0001';
  end if;
  if (select count(*) from _carrito) <> (select count(distinct feria_producto_id) from _carrito) then
    raise exception 'Un producto aparece repetido en la venta; agrupa las cantidades' using errcode = 'P0001';
  end if;

  -- Descuentos por porcentaje y precio especial (por línea).
  update _carrito set descuento = round(precio * cantidad * porcentaje / 100)
   where tipo = 'porcentaje';
  update _carrito set descuento = greatest(precio - precio_especial_centavos, 0) * cantidad
   where tipo = 'precio_especial';

  -- NxM: se juntan las unidades de todos los productos de la misma promo,
  -- se ordenan de mayor a menor precio, se agrupan de N en N y en cada grupo
  -- completo salen gratis las (N-M) más baratas.
  with unidades as (
    select c.feria_producto_id, c.promocion_id, c.precio, c.lleva, c.paga,
           row_number() over (partition by c.promocion_id
                              order by c.precio desc, c.feria_producto_id) as pos,
           count(*)     over (partition by c.promocion_id) as total_unidades
    from _carrito c
    cross join lateral generate_series(1, c.cantidad)
    where c.tipo = 'nxm'
  ), gratis as (
    select feria_producto_id, sum(precio) as descuento
    from unidades
    where (pos - 1) / lleva < total_unidades / lleva     -- pertenece a un grupo completo
      and (pos - 1) % lleva + 1 > paga                   -- es de las que no se pagan
    group by feria_producto_id
  )
  update _carrito c set descuento = g.descuento
  from gratis g where g.feria_producto_id = c.feria_producto_id;

  -- Una promo que no generó descuento no se registra en la línea.
  update _carrito set promocion_id = null, promocion_nombre = null where descuento = 0;

  select sum(precio * cantidad), sum(descuento) into v_subtotal, v_descuento from _carrito;
  v_total := v_subtotal - v_descuento;

  if v_total <> p_total_esperado then
    raise exception 'El total cambió (tablet: %, servidor: %). Actualiza el catálogo y revisa la venta.',
      p_total_esperado, v_total using errcode = 'P0001', hint = 'TOTAL_DISTINTO';
  end if;

  select coalesce(sum(monto_centavos), 0) into v_pagado
  from jsonb_to_recordset(p_pagos) as x(monto_centavos bigint);
  if v_pagado <> v_total then
    raise exception 'Los pagos suman % y el total es %', v_pagado, v_total using errcode = 'P0001';
  end if;

  select coalesce(max(numero), 0) + 1 into v_numero from public.ventas where feria_dia_id = v_dia.id;

  insert into public.ventas (feria_id, feria_dia_id, numero, clave_idempotencia, vendedor_id,
                             subtotal_centavos, descuento_centavos)
  values (v_dia.feria_id, v_dia.id, v_numero, p_clave, auth.uid(), v_subtotal, v_descuento)
  returning id into v_venta_id;

  insert into public.venta_lineas (venta_id, feria_id, feria_producto_id, codigo, nombre,
                                   precio_unitario_centavos, cantidad,
                                   promocion_id, promocion_nombre, descuento_centavos)
  select v_venta_id, v_dia.feria_id, feria_producto_id, codigo, nombre,
         precio, cantidad, promocion_id, promocion_nombre, descuento
  from _carrito;

  -- Las restricciones de la tabla validan últimos 4, referencia, efectivo suficiente, etc.
  insert into public.venta_pagos (venta_id, metodo, monto_centavos, efectivo_recibido_centavos,
                                  tarjeta_ultimos4, referencia)
  select v_venta_id, x.metodo, x.monto_centavos, x.efectivo_recibido_centavos,
         x.tarjeta_ultimos4, nullif(btrim(x.referencia), '')
  from jsonb_to_recordset(p_pagos) as x(metodo public.metodo_pago, monto_centavos bigint,
                                         efectivo_recibido_centavos bigint,
                                         tarjeta_ultimos4 text, referencia text);

  select cambio_centavos into v_cambio from public.venta_pagos
  where venta_id = v_venta_id and metodo = 'efectivo';

  return jsonb_build_object(
    'venta_id', v_venta_id, 'numero', v_numero,
    'subtotal_centavos', v_subtotal, 'descuento_centavos', v_descuento,
    'total_centavos', v_total, 'cambio_centavos', v_cambio, 'repetida', false);
end $$;

-- 9.2 Anular una venta (solo admin, solo con el día abierto).
create function public.anular_venta(p_venta_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_estado public.estado_dia;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede anular ventas' using errcode = '42501';
  end if;

  select d.estado into v_estado
  from public.ventas v join public.feria_dias d on d.id = v.feria_dia_id
  where v.id = p_venta_id
  for update of d;

  if not found then
    raise exception 'La venta no existe' using errcode = 'P0001';
  end if;
  if v_estado <> 'abierto' then
    raise exception 'El día de esa venta está cerrado. Reábrelo para anular.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.anulaciones where venta_id = p_venta_id) then
    raise exception 'La venta ya estaba anulada' using errcode = 'P0001';
  end if;

  insert into public.anulaciones (venta_id, motivo, anulada_por)
  values (p_venta_id, btrim(p_motivo), auth.uid());
end $$;

-- 9.3 Abrir la caja de un día.
create function public.abrir_dia(p_feria_dia_id uuid, p_fondo_centavos bigint default 350000)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia public.feria_dias%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede abrir la caja' using errcode = '42501';
  end if;
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'pendiente' then
    raise exception 'Ese día no está pendiente de abrir' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.feria_dias where estado = 'abierto') then
    raise exception 'Ya hay otro día con la caja abierta. Ciérralo primero.' using errcode = 'P0001';
  end if;

  update public.feria_dias
     set estado = 'abierto', abierto_en = now(), abierto_por = auth.uid(),
         fondo_caja_centavos = p_fondo_centavos
   where id = p_feria_dia_id;
end $$;

-- 9.4 Cerrar la caja: congela ventas del día y guarda el cuadre.
create function public.cerrar_dia(p_feria_dia_id uuid, p_efectivo_contado_centavos bigint, p_notas text default null)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia      public.feria_dias%rowtype;
  v_esperado bigint;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cerrar la caja' using errcode = '42501';
  end if;
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'abierto' then
    raise exception 'Ese día no tiene la caja abierta' using errcode = 'P0001';
  end if;
  if p_efectivo_contado_centavos is null or p_efectivo_contado_centavos < 0 then
    raise exception 'Indica el efectivo contado en caja' using errcode = 'P0001';
  end if;

  select v_dia.fondo_caja_centavos + coalesce(sum(p.monto_centavos), 0) into v_esperado
  from public.ventas v
  join public.venta_pagos p on p.venta_id = v.id and p.metodo = 'efectivo'
  where v.feria_dia_id = v_dia.id
    and not exists (select 1 from public.anulaciones a where a.venta_id = v.id);

  update public.feria_dias
     set estado = 'cerrado', cerrado_en = now(), cerrado_por = auth.uid(),
         efectivo_esperado_centavos = v_esperado,
         efectivo_contado_centavos = p_efectivo_contado_centavos,
         notas_cierre = p_notas
   where id = p_feria_dia_id;

  return jsonb_build_object('efectivo_esperado_centavos', v_esperado,
                            'efectivo_contado_centavos', p_efectivo_contado_centavos,
                            'diferencia_centavos', p_efectivo_contado_centavos - v_esperado);
end $$;

-- 9.5 Reabrir un día cerrado (con motivo, queda en auditoría).
create function public.reabrir_dia(p_feria_dia_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia public.feria_dias%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede reabrir la caja' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo de la reapertura' using errcode = 'P0001';
  end if;
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'cerrado' then
    raise exception 'Ese día no está cerrado' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.feria_dias where estado = 'abierto') then
    raise exception 'Ya hay otro día con la caja abierta. Ciérralo primero.' using errcode = 'P0001';
  end if;

  insert into public.auditoria (actor_id, tabla, accion, registro_id, antes, despues)
  values (auth.uid(), 'feria_dias', 'REABRIR_DIA', p_feria_dia_id::text,
          to_jsonb(v_dia), jsonb_build_object('motivo', btrim(p_motivo)));

  update public.feria_dias
     set estado = 'abierto', cerrado_en = null, cerrado_por = null,
         efectivo_esperado_centavos = null, efectivo_contado_centavos = null
   where id = p_feria_dia_id;
end $$;

-- 9.6 Copiar el catálogo de una feria a otra (no pisa lo que ya exista).
create function public.duplicar_catalogo(p_feria_origen uuid, p_feria_destino uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_n integer;
begin
  if not public.es_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  insert into public.feria_productos (feria_id, producto_id, precio_centavos, activo)
  select p_feria_destino, producto_id, precio_centavos, true
  from public.feria_productos where feria_id = p_feria_origen and activo
  on conflict (feria_id, producto_id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- 9.7 Copiar promociones de otra feria (p. ej. la Navidad pasada).
--     Los productos se emparejan por código; los días no se copian.
create function public.copiar_promociones(p_feria_origen uuid, p_feria_destino uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  r      record;
  v_new  uuid;
  v_n    integer := 0;
begin
  if not public.es_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  for r in select * from public.promociones where feria_id = p_feria_origen and activa loop
    insert into public.promociones (feria_id, nombre, tipo, alcance, lleva, paga, porcentaje,
                                    precio_especial_centavos, activa)
    values (p_feria_destino, r.nombre, r.tipo, r.alcance, r.lleva, r.paga, r.porcentaje,
            r.precio_especial_centavos, true)
    returning id into v_new;

    insert into public.promocion_productos (promocion_id, feria_producto_id, feria_id)
    select v_new, fp_dest.id, p_feria_destino
    from public.promocion_productos pp
    join public.feria_productos fp_orig on fp_orig.id = pp.feria_producto_id
    join public.feria_productos fp_dest on fp_dest.producto_id = fp_orig.producto_id
                                        and fp_dest.feria_id = p_feria_destino
    where pp.promocion_id = r.id;

    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- =============================================================================
-- 10. Vistas de reportes (respetan RLS: solo el admin ve datos)
-- =============================================================================
create view public.v_ventas with (security_invoker = true) as
select v.*,
       (a.venta_id is not null) as anulada,
       a.motivo as motivo_anulacion,
       a.anulada_en,
       pe.nombre as vendedor_nombre
from public.ventas v
left join public.anulaciones a on a.venta_id = v.id
join public.perfiles pe on pe.id = v.vendedor_id;

create view public.v_resumen_dia with (security_invoker = true) as
with validas as (
  select v.* from public.ventas v
  where not exists (select 1 from public.anulaciones a where a.venta_id = v.id)
), pagos as (
  select v.feria_dia_id,
         sum(p.monto_centavos) filter (where p.metodo = 'efectivo')      as efectivo,
         sum(p.monto_centavos) filter (where p.metodo = 'tarjeta')       as tarjeta,
         sum(p.monto_centavos) filter (where p.metodo = 'transferencia') as transferencia
  from validas v join public.venta_pagos p on p.venta_id = v.id
  group by v.feria_dia_id
)
select d.id as feria_dia_id, d.feria_id, d.fecha, d.estado,
       (select count(*) from validas v where v.feria_dia_id = d.id)                         as ventas_validas,
       (select count(*) from public.ventas v join public.anulaciones a on a.venta_id = v.id
         where v.feria_dia_id = d.id)                                                       as ventas_anuladas,
       coalesce((select sum(subtotal_centavos)  from validas v where v.feria_dia_id = d.id), 0) as subtotal_centavos,
       coalesce((select sum(descuento_centavos) from validas v where v.feria_dia_id = d.id), 0) as descuento_centavos,
       coalesce((select sum(total_centavos)     from validas v where v.feria_dia_id = d.id), 0) as total_centavos,
       coalesce(p.efectivo, 0)      as efectivo_centavos,
       coalesce(p.tarjeta, 0)       as tarjeta_centavos,
       coalesce(p.transferencia, 0) as transferencia_centavos,
       d.fondo_caja_centavos,
       d.fondo_caja_centavos + coalesce(p.efectivo, 0) as efectivo_esperado_centavos,
       d.efectivo_contado_centavos,
       d.diferencia_centavos
from public.feria_dias d
left join pagos p on p.feria_dia_id = d.id
where (select public.es_admin());

-- Base para el exportable a PCGROUP (formato final pendiente del archivo de ejemplo).
create view public.v_facturacion_dia with (security_invoker = true) as
select v.feria_dia_id, l.codigo, l.nombre, l.precio_unitario_centavos,
       sum(l.cantidad)           as cantidad,
       sum(l.subtotal_centavos)  as subtotal_centavos,
       sum(l.descuento_centavos) as descuento_centavos,
       sum(l.total_centavos)     as total_centavos
from public.ventas v
join public.venta_lineas l on l.venta_id = v.id
where not exists (select 1 from public.anulaciones a where a.venta_id = v.id)
group by v.feria_dia_id, l.codigo, l.nombre, l.precio_unitario_centavos;

create view public.v_descuentos_promocion with (security_invoker = true) as
select v.feria_dia_id, l.promocion_id, l.promocion_nombre,
       count(distinct v.id)      as ventas,
       sum(l.descuento_centavos) as descuento_centavos
from public.ventas v
join public.venta_lineas l on l.venta_id = v.id
where l.promocion_id is not null
  and not exists (select 1 from public.anulaciones a where a.venta_id = v.id)
group by v.feria_dia_id, l.promocion_id, l.promocion_nombre;

-- =============================================================================
-- 11. Seguridad: RLS y permisos
-- =============================================================================
alter table public.perfiles            enable row level security;
alter table public.ferias              enable row level security;
alter table public.feria_dias          enable row level security;
alter table public.productos           enable row level security;
alter table public.feria_productos     enable row level security;
alter table public.promociones         enable row level security;
alter table public.promocion_productos enable row level security;
alter table public.promocion_dias      enable row level security;
alter table public.ventas              enable row level security;
alter table public.venta_lineas        enable row level security;
alter table public.venta_pagos         enable row level security;
alter table public.anulaciones         enable row level security;
alter table public.auditoria           enable row level security;
alter table privado.intentos_pin       enable row level security;

-- Permisos EXPLÍCITOS. No dependemos de los permisos automáticos de Supabase
-- (el proyecto se creó con "Grant API access automatically" desmarcado), así
-- que esta sección da el mismo resultado con esa opción marcada o no:
-- primero se quita todo y luego se concede solo lo necesario.
revoke all on all tables    in schema public from anon, authenticated, service_role;
revoke all on all functions in schema public from anon, authenticated, public;
revoke all on all functions in schema privado from anon, authenticated, public;

-- anon: nada. (El login de vendedores pasa por el servidor Next.js.)

-- authenticated: leer (el RLS decide qué filas ve cada rol).
grant select on
  public.perfiles, public.ferias, public.feria_dias, public.productos, public.feria_productos,
  public.promociones, public.promocion_productos, public.promocion_dias,
  public.ventas, public.venta_lineas, public.venta_pagos, public.anulaciones, public.auditoria,
  public.v_ventas, public.v_resumen_dia, public.v_facturacion_dia, public.v_descuentos_promocion
to authenticated;

-- authenticated: escribir configuración (el RLS solo deja pasar al admin).
grant insert, update, delete on
  public.ferias, public.productos, public.feria_productos,
  public.promociones, public.promocion_productos, public.promocion_dias
to authenticated;
grant update (nombre, rol, activo) on public.perfiles to authenticated;
-- ventas, líneas, pagos, anulaciones, días y auditoría: sin escritura directa; solo vía RPC.

-- service_role (solo en el servidor): crear perfiles de usuarios y tareas de
-- mantenimiento. Las ventas siguen protegidas por los triggers de inmutabilidad.
grant select, insert, update, delete on all tables in schema public to service_role;

grant usage on schema privado to service_role;
grant select, insert, update, delete on privado.intentos_pin to service_role;

-- perfiles: cada quien ve el suyo; el admin ve y edita todos.
-- (Crear usuarios requiere la API de Auth con service_role, desde el servidor.)
create policy perfiles_select on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));
create policy perfiles_update on public.perfiles for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- ferias / catálogo / promociones: admin todo; vendedor solo lee la feria en curso.
create policy ferias_select on public.ferias for select to authenticated
  using ((select public.es_admin()) or ((select public.es_usuario_activo()) and public.feria_en_curso(id)));
create policy ferias_admin on public.ferias for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy feria_dias_select on public.feria_dias for select to authenticated
  using ((select public.es_admin()) or ((select public.es_usuario_activo()) and estado = 'abierto'));

create policy productos_select on public.productos for select to authenticated
  using ((select public.es_usuario_activo()));
create policy productos_admin on public.productos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy feria_productos_select on public.feria_productos for select to authenticated
  using ((select public.es_admin())
         or ((select public.es_usuario_activo()) and activo and public.feria_en_curso(feria_id)));
create policy feria_productos_admin on public.feria_productos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy promociones_select on public.promociones for select to authenticated
  using ((select public.es_admin())
         or ((select public.es_usuario_activo()) and activa and public.feria_en_curso(feria_id)));
create policy promociones_admin on public.promociones for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy promocion_productos_select on public.promocion_productos for select to authenticated
  using ((select public.es_admin()) or ((select public.es_usuario_activo()) and public.feria_en_curso(feria_id)));
create policy promocion_productos_admin on public.promocion_productos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

create policy promocion_dias_select on public.promocion_dias for select to authenticated
  using ((select public.es_admin()) or ((select public.es_usuario_activo()) and public.feria_en_curso(feria_id)));
create policy promocion_dias_admin on public.promocion_dias for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- Datos sensibles: solo admin, solo lectura.
create policy ventas_admin       on public.ventas       for select to authenticated using ((select public.es_admin()));
create policy venta_lineas_admin on public.venta_lineas for select to authenticated using ((select public.es_admin()));
create policy venta_pagos_admin  on public.venta_pagos  for select to authenticated using ((select public.es_admin()));
create policy anulaciones_admin  on public.anulaciones  for select to authenticated using ((select public.es_admin()));
create policy auditoria_admin    on public.auditoria    for select to authenticated using ((select public.es_admin()));

-- RPC disponibles para usuarios autenticados (cada una valida el rol adentro).
grant execute on function public.rol_actual()                                   to authenticated;
grant execute on function public.es_admin()                                     to authenticated;
grant execute on function public.es_usuario_activo()                            to authenticated;
grant execute on function public.feria_en_curso(uuid)                           to authenticated;
grant execute on function public.registrar_venta(uuid, uuid, jsonb, jsonb, bigint) to authenticated;
grant execute on function public.anular_venta(uuid, text)                       to authenticated;
grant execute on function public.abrir_dia(uuid, bigint)                        to authenticated;
grant execute on function public.cerrar_dia(uuid, bigint, text)                 to authenticated;
grant execute on function public.reabrir_dia(uuid, text)                        to authenticated;
grant execute on function public.duplicar_catalogo(uuid, uuid)                  to authenticated;
grant execute on function public.copiar_promociones(uuid, uuid)                 to authenticated;
