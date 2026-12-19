-- =============================================================================
-- Panel de administración (17 dic 2026).
--
-- guardar_promocion: crea o edita una promoción con sus productos y días en
-- UNA transacción. Desde la API serían varias peticiones sueltas: si la regla
-- de "una promo por producto y día" rechazaba la última, las anteriores ya
-- habrían quitado productos y la promo quedaba a medias.
--
-- Las reglas siguen en la base: solapes (trigger diferido), parámetros según el
-- tipo (check) y promo usada en ventas = reglas congeladas (trigger).
-- =============================================================================

create function public.guardar_promocion(
  p_feria_id                 uuid,
  p_promocion_id             uuid,     -- null = nueva
  p_nombre                   text,
  p_tipo                     public.tipo_promocion,
  p_alcance                  public.alcance_promocion,
  p_lleva                    smallint,
  p_paga                     smallint,
  p_porcentaje               numeric,
  p_precio_especial_centavos bigint,
  p_activa                   boolean,
  p_productos                uuid[],   -- feria_productos.id; se ignora con todo_catalogo
  p_dias                     uuid[]    -- feria_dias.id; vacío = todos los días
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_promocion_id;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede guardar promociones' using errcode = '42501';
  end if;

  if p_alcance = 'productos' and coalesce(cardinality(p_productos), 0) = 0 then
    raise exception 'Elige al menos un producto para la promoción' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.promociones (feria_id, nombre, tipo, alcance, lleva, paga, porcentaje,
                                    precio_especial_centavos, activa)
    values (p_feria_id, btrim(p_nombre), p_tipo, p_alcance, p_lleva, p_paga, p_porcentaje,
            p_precio_especial_centavos, coalesce(p_activa, true))
    returning id into v_id;
  else
    update public.promociones
       set nombre = btrim(p_nombre), tipo = p_tipo, alcance = p_alcance,
           lleva = p_lleva, paga = p_paga, porcentaje = p_porcentaje,
           precio_especial_centavos = p_precio_especial_centavos,
           activa = coalesce(p_activa, activa)
     where id = v_id and feria_id = p_feria_id;
    if not found then
      raise exception 'La promoción no existe en esta feria' using errcode = 'P0001';
    end if;
  end if;

  -- Productos: se quita lo que ya no está y se agrega lo nuevo (así la
  -- auditoría solo registra cambios reales).
  delete from public.promocion_productos
   where promocion_id = v_id
     and (p_alcance = 'todo_catalogo' or not (feria_producto_id = any (coalesce(p_productos, '{}'))));
  if p_alcance = 'productos' then
    insert into public.promocion_productos (promocion_id, feria_producto_id, feria_id)
    select v_id, x, p_feria_id from unnest(p_productos) as x
    on conflict do nothing;
  end if;

  delete from public.promocion_dias
   where promocion_id = v_id and not (feria_dia_id = any (coalesce(p_dias, '{}')));
  insert into public.promocion_dias (promocion_id, feria_dia_id, feria_id)
  select v_id, x, p_feria_id from unnest(coalesce(p_dias, '{}')) as x
  on conflict do nothing;

  return v_id;
end $$;

revoke all on function public.guardar_promocion(uuid, uuid, text, public.tipo_promocion, public.alcance_promocion,
  smallint, smallint, numeric, bigint, boolean, uuid[], uuid[]) from public, anon;
grant execute on function public.guardar_promocion(uuid, uuid, text, public.tipo_promocion, public.alcance_promocion,
  smallint, smallint, numeric, bigint, boolean, uuid[], uuid[]) to authenticated;
