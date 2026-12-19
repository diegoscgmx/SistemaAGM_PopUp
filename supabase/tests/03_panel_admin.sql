-- Escenarios de la migración 20261217000000_panel_admin (guardar_promocion).
-- Se ejecuta con psql sobre una BD con 00_stub_supabase.sql + TODAS las migraciones.
-- Cada bloque falla con ERROR si algo no se comporta como se espera.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');
insert into public.perfiles (id, nombre, rol) values
  ('00000000-0000-0000-0000-00000000000a', 'Compañera Admin', 'admin'),
  ('00000000-0000-0000-0000-00000000000b', 'Diego', 'vendedor');

create schema t;
create function t.igual(p_real anyelement, p_esperado anyelement, p_que text) returns void language plpgsql as $$
begin
  if p_real is distinct from p_esperado then
    raise exception '% => esperado %, real %', p_que, p_esperado, p_real;
  end if;
end $$;
create function t.debe_fallar(p_sql text, p_contiene text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_contiene in sqlerrm) = 0 then
      raise exception 'Falló con otro error. Esperaba "%", llegó "%"', p_contiene, sqlerrm;
    end if;
    return;
  end;
  raise exception 'Debía fallar y no falló: %', p_sql;
end $$;
grant usage on schema t to anon, authenticated, service_role;
grant execute on all functions in schema t to anon, authenticated, service_role;

insert into public.ferias (id, nombre, fecha_inicio, fecha_fin)
values ('f0000000-0000-0000-0000-000000000001', 'Feria', '2026-12-19', '2026-12-20');
insert into public.productos (id, codigo, nombre) values
  ('a0000000-0000-0000-0000-000000000001', 'P1', 'Pulsera'),
  ('a0000000-0000-0000-0000-000000000002', 'P2', 'Aretes'),
  ('a0000000-0000-0000-0000-000000000003', 'P3', 'Anillo');
insert into public.feria_productos (id, feria_id, producto_id, precio_centavos) values
  ('b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 90000),
  ('b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 45000),
  ('b0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 30000);

\echo '1. El admin crea una promo con productos y un día, y la edita en una sola llamada'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare
  v uuid;
  d1 uuid := (select id from public.feria_dias where fecha = '2026-12-19');
  d2 uuid := (select id from public.feria_dias where fecha = '2026-12-20');
begin
  v := public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, '  2x1 pulseras ', 'nxm', 'productos',
    2::smallint, 1::smallint, null, null, true,
    array['b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002']::uuid[], array[d1]);
  perform t.igual((select nombre from public.promociones where id = v), '2x1 pulseras', 'nombre sin espacios');
  perform t.igual((select count(*) from public.promocion_productos where promocion_id = v), 2::bigint, 'dos productos');
  perform t.igual((select count(*) from public.promocion_dias where promocion_id = v), 1::bigint, 'un día');

  -- Editar: cambia un producto, pasa al otro día y a porcentaje.
  perform public.guardar_promocion('f0000000-0000-0000-0000-000000000001', v, '10% aretes', 'porcentaje', 'productos',
    null, null, 10, null, true,
    array['b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003']::uuid[], array[d2]);
  perform t.igual((select tipo::text from public.promociones where id = v), 'porcentaje', 'tipo editado');
  perform t.igual((select array_agg(feria_producto_id order by feria_producto_id) from public.promocion_productos where promocion_id = v),
    array['b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003']::uuid[], 'productos editados');
  perform t.igual((select array_agg(feria_dia_id) from public.promocion_dias where promocion_id = v), array[d2], 'día editado');

  -- Todo el catálogo y todos los días: se vacían las listas.
  perform public.guardar_promocion('f0000000-0000-0000-0000-000000000001', v, '10% todo', 'porcentaje', 'todo_catalogo',
    null, null, 10, null, false, null, '{}');
  perform t.igual((select count(*) from public.promocion_productos where promocion_id = v), 0::bigint, 'sin productos');
  perform t.igual((select count(*) from public.promocion_dias where promocion_id = v), 0::bigint, 'todos los días');
  perform t.igual((select activa from public.promociones where id = v), false, 'desactivada');
end $$;
commit;

\echo '2. Reglas: sin productos, parámetros mal y promo de otra feria'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'x', 'nxm', 'productos',
  2::smallint, 1::smallint, null, null, true, '{}', '{}') $q$, 'al menos un producto');
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'x', 'nxm', 'todo_catalogo',
  1::smallint, 2::smallint, null, null, true, null, '{}') $q$, 'parametros_segun_tipo');
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', gen_random_uuid(), 'x', 'porcentaje',
  'todo_catalogo', null, null, 10, null, true, null, '{}') $q$, 'no existe en esta feria');
commit;

\echo '3. Si la regla de solapes rechaza, no queda nada a medias'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'Anillos a 250', 'precio_especial', 'productos',
  null, null, null, 25000, true, array['b0000000-0000-0000-0000-000000000003']::uuid[], '{}');
commit;
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
do $$
declare v uuid := (select id from public.promociones where nombre = 'Anillos a 250');
begin
  begin
    -- Otra promo activa con el anillo: la transacción completa se revierte.
    perform public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'Choca', 'porcentaje', 'productos',
      null, null, 5, null, true, array['b0000000-0000-0000-0000-000000000003']::uuid[], '{}');
    set constraints all immediate;
    raise exception 'Debía chocar';
  exception when others then
    if sqlerrm = 'Debía chocar' then raise; end if;
  end;
  perform t.igual((select count(*) from public.promociones where nombre = 'Choca'), 0::bigint, 'sin promo a medias');
  perform t.igual((select count(*) from public.promocion_productos where promocion_id = v), 1::bigint, 'la otra intacta');
end $$;
commit;

\echo '4. Un vendedor y el anónimo no pueden guardar promociones'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'x', 'porcentaje', 'todo_catalogo',
  null, null, 10, null, true, null, '{}') $q$, 'Solo un administrador');
commit;
begin;
set local role anon;
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, 'x', 'porcentaje', 'todo_catalogo',
  null, null, 10, null, true, null, '{}') $q$, 'permission denied');
commit;

\echo 'OK panel admin'
