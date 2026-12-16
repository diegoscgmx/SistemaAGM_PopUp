-- Pagos en efectivo con dólares: el cliente da US$, se abona su equivalente
-- en córdobas a la tasa de ajustes, y el cambio se da siempre en córdobas.
-- La tasa usada queda guardada en cada pago. El cierre cuenta los dólares aparte.

-- 1. Pagos -------------------------------------------------------------------
alter table public.venta_pagos
  add column dolares_recibidos_centavos bigint check (dolares_recibidos_centavos > 0),
  add column tasa_dolar numeric(10, 4) check (tasa_dolar > 0),
  add constraint datos_dolares check (
    (metodo = 'dolares') = (dolares_recibidos_centavos is not null)
    and (metodo = 'dolares') = (tasa_dolar is not null)
  ),
  add constraint dolares_suficientes check (round(dolares_recibidos_centavos * tasa_dolar) >= monto_centavos);

-- El cambio ahora también sale de los pagos en dólares (en córdobas).
-- Es una columna calculada: se recrea con la fórmula nueva, ningún dato se pierde.
alter table public.venta_pagos drop column cambio_centavos;
alter table public.venta_pagos add column cambio_centavos bigint generated always as (
  coalesce(efectivo_recibido_centavos, round(dolares_recibidos_centavos * tasa_dolar)::bigint) - monto_centavos
) stored;

create unique index un_dolares_por_venta on public.venta_pagos (venta_id) where metodo = 'dolares';

-- 2. Cierre: dólares contados aparte -------------------------------------------
alter table public.feria_dias
  add column dolares_esperados_centavos bigint,
  add column dolares_contados_centavos bigint check (dolares_contados_centavos >= 0),
  add column diferencia_dolares_centavos bigint generated always as
    (dolares_contados_centavos - dolares_esperados_centavos) stored;

-- 3. Registrar venta con dólares ------------------------------------------------
create or replace function public.registrar_venta(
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
  v_tasa      numeric;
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
      'cambio_centavos', (select sum(cambio_centavos) from public.venta_pagos
                          where venta_id = v_existente.id),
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

  -- Dólares: la tasa la pone el servidor (ajustes). Si la tablet calculó con
  -- otra tasa (la admin la cambió mientras cobraban), se rechaza.
  select tasa_dolar into v_tasa from public.ajustes;
  if exists (select 1 from jsonb_to_recordset(p_pagos) as x(metodo text, tasa_dolar numeric)
             where x.metodo = 'dolares' and x.tasa_dolar is distinct from v_tasa) then
    raise exception 'La tasa del dólar cambió a %. Revisa el cobro.', v_tasa
      using errcode = 'P0001', hint = 'TASA_DISTINTA';
  end if;

  -- Las restricciones de la tabla validan últimos 4, referencia, efectivo suficiente, etc.
  insert into public.venta_pagos (venta_id, metodo, monto_centavos, efectivo_recibido_centavos,
                                  tarjeta_ultimos4, referencia, dolares_recibidos_centavos, tasa_dolar)
  select v_venta_id, x.metodo, x.monto_centavos, x.efectivo_recibido_centavos,
         x.tarjeta_ultimos4, nullif(btrim(x.referencia), ''),
         x.dolares_recibidos_centavos, case when x.metodo = 'dolares' then v_tasa end
  from jsonb_to_recordset(p_pagos) as x(metodo public.metodo_pago, monto_centavos bigint,
                                         efectivo_recibido_centavos bigint,
                                         tarjeta_ultimos4 text, referencia text,
                                         dolares_recibidos_centavos bigint);

  -- Cambio total, siempre en córdobas (efectivo C$ y dólares).
  select sum(cambio_centavos) into v_cambio from public.venta_pagos where venta_id = v_venta_id;

  return jsonb_build_object(
    'venta_id', v_venta_id, 'numero', v_numero,
    'subtotal_centavos', v_subtotal, 'descuento_centavos', v_descuento,
    'total_centavos', v_total, 'cambio_centavos', v_cambio, 'repetida', false);
end $$;

-- 4. Cerrar la caja contando córdobas y dólares -----------------------------------
drop function public.cerrar_dia(uuid, bigint, text);
create function public.cerrar_dia(
  p_feria_dia_id uuid,
  p_efectivo_contado_centavos bigint,
  p_notas text default null,
  p_dolares_contados_centavos bigint default 0
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia      public.feria_dias%rowtype;
  v_esperado bigint;
  v_dolares  bigint;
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
  if p_dolares_contados_centavos is null or p_dolares_contados_centavos < 0 then
    raise exception 'Indica los dólares contados en caja' using errcode = 'P0001';
  end if;

  -- Córdobas: fondo + lo cobrado en efectivo C$ − el cambio dado por pagos en dólares.
  -- Dólares: todo lo recibido en US$.
  select v_dia.fondo_caja_centavos
           + coalesce(sum(p.monto_centavos) filter (where p.metodo = 'efectivo'), 0)
           - coalesce(sum(p.cambio_centavos) filter (where p.metodo = 'dolares'), 0),
         coalesce(sum(p.dolares_recibidos_centavos), 0)
    into v_esperado, v_dolares
  from public.ventas v
  join public.venta_pagos p on p.venta_id = v.id and p.metodo in ('efectivo', 'dolares')
  where v.feria_dia_id = v_dia.id
    and not exists (select 1 from public.anulaciones a where a.venta_id = v.id);
  v_esperado := coalesce(v_esperado, v_dia.fondo_caja_centavos);

  update public.feria_dias
     set estado = 'cerrado', cerrado_en = now(), cerrado_por = auth.uid(),
         efectivo_esperado_centavos = v_esperado,
         efectivo_contado_centavos = p_efectivo_contado_centavos,
         dolares_esperados_centavos = v_dolares,
         dolares_contados_centavos = p_dolares_contados_centavos,
         notas_cierre = p_notas
   where id = p_feria_dia_id;

  return jsonb_build_object('efectivo_esperado_centavos', v_esperado,
                            'efectivo_contado_centavos', p_efectivo_contado_centavos,
                            'diferencia_centavos', p_efectivo_contado_centavos - v_esperado,
                            'dolares_esperados_centavos', v_dolares,
                            'dolares_contados_centavos', p_dolares_contados_centavos,
                            'diferencia_dolares_centavos', p_dolares_contados_centavos - v_dolares);
end $$;

create or replace function public.reabrir_dia(p_feria_dia_id uuid, p_motivo text)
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
         efectivo_esperado_centavos = null, efectivo_contado_centavos = null,
         dolares_esperados_centavos = null, dolares_contados_centavos = null
   where id = p_feria_dia_id;
end $$;

-- 5. Resumen del día con dólares -----------------------------------------------
create or replace view public.v_resumen_dia with (security_invoker = true) as
with validas as (
  select v.* from public.ventas v
  where not exists (select 1 from public.anulaciones a where a.venta_id = v.id)
), pagos as (
  select v.feria_dia_id,
         sum(p.monto_centavos) filter (where p.metodo = 'efectivo')      as efectivo,
         sum(p.monto_centavos) filter (where p.metodo = 'tarjeta')       as tarjeta,
         sum(p.monto_centavos) filter (where p.metodo = 'transferencia') as transferencia,
         sum(p.monto_centavos) filter (where p.metodo = 'dolares')       as dolares,
         sum(p.dolares_recibidos_centavos)                              as dolares_recibidos,
         sum(p.cambio_centavos) filter (where p.metodo = 'dolares')     as cambio_dolares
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
       -- El cambio de los pagos en dólares sale de la caja de córdobas.
       d.fondo_caja_centavos + coalesce(p.efectivo, 0) - coalesce(p.cambio_dolares, 0) as efectivo_esperado_centavos,
       d.efectivo_contado_centavos,
       d.diferencia_centavos,
       coalesce(p.dolares, 0)           as dolares_centavos,           -- en córdobas, lo que cubrieron
       coalesce(p.dolares_recibidos, 0) as dolares_recibidos_centavos, -- en US$, lo que debe haber
       d.dolares_contados_centavos,
       d.diferencia_dolares_centavos
from public.feria_dias d
left join pagos p on p.feria_dia_id = d.id
where (select public.es_admin());

-- 6. Permisos ------------------------------------------------------------------
revoke all on function public.cerrar_dia(uuid, bigint, text, bigint) from public, anon;
grant execute on function public.cerrar_dia(uuid, bigint, text, bigint) to authenticated;
