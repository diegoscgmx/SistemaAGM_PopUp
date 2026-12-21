-- Dos huecos en la regla de "una promoción por producto y día".
--
-- 1. Mover las fechas de la feria borra los días que quedan fuera, y con ellos
--    sus filas de promocion_dias. Una promo que solo valía esos días se quedaba
--    sin filas, y sin filas significa "todos los días": el 20% del 24 de
--    diciembre pasaba a cobrarse la feria entera. Ahora el cambio de fechas se
--    rechaza y la admin decide qué hacer con esa promo.
--
-- 2. Dos promos de todo el catálogo el mismo día pasaban la validación si el
--    catálogo estaba vacío (no había producto con el que chocar). Al importar
--    el catálogo después quedaban las dos activas, y la tablet y la base podían
--    escoger una distinta. Entre promos de todo el catálogo basta con que
--    compartan un día.

create or replace function privado.sincronizar_dias_feria()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_promo text;
begin
  if exists (
    select 1 from public.feria_dias d
    where d.feria_id = new.id
      and (d.fecha < new.fecha_inicio or d.fecha > new.fecha_fin)
      and (d.estado <> 'pendiente' or exists (select 1 from public.ventas v where v.feria_dia_id = d.id))
  ) then
    raise exception 'No se pueden quitar fechas de la feria que ya tuvieron caja abierta o ventas';
  end if;

  select p.nombre into v_promo
  from public.promociones p
  where p.feria_id = new.id
    and exists (select 1 from public.promocion_dias x where x.promocion_id = p.id)
    and not exists (
      select 1 from public.promocion_dias x
      join public.feria_dias d on d.id = x.feria_dia_id
      where x.promocion_id = p.id and d.fecha between new.fecha_inicio and new.fecha_fin)
  order by p.nombre
  limit 1;
  if found then
    raise exception 'La promoción "%" solo aplica en fechas que quedarían fuera de la feria. Cambia sus días o bórrala antes de mover las fechas.',
      v_promo using errcode = 'P0001';
  end if;

  delete from public.feria_dias d
  where d.feria_id = new.id and (d.fecha < new.fecha_inicio or d.fecha > new.fecha_fin);

  insert into public.feria_dias (feria_id, fecha)
  select new.id, g::date from generate_series(new.fecha_inicio, new.fecha_fin, interval '1 day') g
  on conflict (feria_id, fecha) do nothing;
  return null;
end $$;

create or replace function privado.validar_promociones_feria(p_feria_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  conflicto record;
begin
  with aplica_dia as (
    select p.id as promo_id, p.nombre, p.alcance, d.id as dia_id, d.fecha
    from public.promociones p
    join public.feria_dias d on d.feria_id = p.feria_id
    where p.feria_id = p_feria_id and p.activa
      and (not exists (select 1 from public.promocion_dias x where x.promocion_id = p.id)
           or exists (select 1 from public.promocion_dias x where x.promocion_id = p.id and x.feria_dia_id = d.id))
  )
  select a.nombre as una, b.nombre as otra, a.fecha into conflicto
  from aplica_dia a
  join aplica_dia b on b.dia_id = a.dia_id and b.promo_id > a.promo_id
  where a.alcance = 'todo_catalogo' and b.alcance = 'todo_catalogo'
  order by a.fecha
  limit 1;

  if found then
    raise exception 'Las promociones "%" y "%" aplican a todo el catálogo el %. Desactiva una o limita sus días.',
      conflicto.una, conflicto.otra, conflicto.fecha
      using errcode = 'P0001';
  end if;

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
