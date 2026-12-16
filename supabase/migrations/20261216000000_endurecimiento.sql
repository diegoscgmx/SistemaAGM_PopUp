-- =============================================================================
-- Endurecimiento tras la revisión de código (16 dic 2026).
--   1. PIN: el intento se reserva ANTES de probar el PIN, para que muchas
--      peticiones simultáneas no se salten el límite de 5.
--   2. registrar_venta: un reintento devuelve las líneas que sí se guardaron,
--      para que la tablet no pierda lo que se agregó después.
--   3. Promociones: quitar días también valida que no queden solapes.
-- =============================================================================

-- 1. PIN -----------------------------------------------------------------------
-- Reserva un intento. El "for update" pone en fila las peticiones simultáneas.
-- Devuelve {"permitido": bool, "restantes": int, "bloqueado_hasta": timestamptz|null}.
-- El quinto intento todavía se prueba; si falla, ya queda bloqueado 15 minutos.
-- Si acierta, el servidor llama pin_registrar_intento(id, true) y borra todo.
create function public.pin_reservar_intento(p_perfil_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c_max  constant smallint := 5;
  v_fila privado.intentos_pin%rowtype;
begin
  insert into privado.intentos_pin (perfil_id) values (p_perfil_id)
  on conflict (perfil_id) do nothing;
  select * into v_fila from privado.intentos_pin where perfil_id = p_perfil_id for update;

  if v_fila.bloqueado_hasta > now() then
    return jsonb_build_object('permitido', false, 'restantes', 0, 'bloqueado_hasta', v_fila.bloqueado_hasta);
  end if;
  if v_fila.bloqueado_hasta is not null then
    v_fila.fallidos := 0;
    v_fila.bloqueado_hasta := null;
  end if;

  v_fila.fallidos := v_fila.fallidos + 1;
  if v_fila.fallidos >= c_max then
    v_fila.bloqueado_hasta := now() + interval '15 minutes';
  end if;
  update privado.intentos_pin
     set fallidos = v_fila.fallidos, bloqueado_hasta = v_fila.bloqueado_hasta
   where perfil_id = p_perfil_id;

  return jsonb_build_object('permitido', true, 'restantes', c_max - v_fila.fallidos,
                            'bloqueado_hasta', v_fila.bloqueado_hasta);
end $$;

-- El PIN no se llegó a probar (Supabase no respondió o limitó): no cuenta.
create function public.pin_devolver_intento(p_perfil_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update privado.intentos_pin
     set fallidos = greatest(fallidos - 1, 0),
         bloqueado_hasta = case when fallidos - 1 < 5 then null else bloqueado_hasta end
   where perfil_id = p_perfil_id
$$;

revoke all on function public.pin_reservar_intento(uuid) from public, anon, authenticated;
revoke all on function public.pin_devolver_intento(uuid) from public, anon, authenticated;
grant execute on function public.pin_reservar_intento(uuid) to service_role;
grant execute on function public.pin_devolver_intento(uuid) to service_role;

-- 2. Registrar venta -------------------------------------------------------------
-- Cambios sobre 20261215030000:
--   * El reintento se reconoce aunque el día ya se haya cerrado.
--   * La respuesta repetida incluye "lineas" (lo que de verdad quedó guardado).
--   * p_total_esperado nulo ya no se salta la comparación del total.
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
  if not found then
    raise exception 'El día no está abierto para ventas' using errcode = 'P0001';
  end if;

  -- Idempotencia (después del bloqueo, para que dos reintentos no choquen).
  select * into v_existente from public.ventas
  where clave_idempotencia = p_clave and feria_dia_id = v_dia.id;
  if found then
    return jsonb_build_object(
      'venta_id', v_existente.id, 'numero', v_existente.numero,
      'total_centavos', v_existente.total_centavos,
      'cambio_centavos', (select sum(cambio_centavos) from public.venta_pagos
                          where venta_id = v_existente.id),
      'lineas', (select jsonb_agg(jsonb_build_object('feria_producto_id', l.feria_producto_id,
                                                     'cantidad', l.cantidad))
                 from public.venta_lineas l where l.venta_id = v_existente.id),
      'repetida', true);
  end if;

  if v_dia.estado <> 'abierto' then
    raise exception 'El día no está abierto para ventas' using errcode = 'P0001';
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

  if v_total is distinct from p_total_esperado then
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

-- 3. Promociones: borrar días también puede crear solapes -------------------------
drop trigger t_promocion_dias_solapes on public.promocion_dias;
create constraint trigger t_promocion_dias_solapes after insert or update or delete on public.promocion_dias
  deferrable initially deferred for each row execute function privado.t_validar_promociones();
