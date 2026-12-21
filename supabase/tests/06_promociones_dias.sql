-- Escenarios de la migración 20261220010000_promociones_dias.
-- Se ejecuta con psql sobre una BD con 00_stub_supabase.sql + TODAS las migraciones.
-- Cada bloque falla con ERROR si algo no se comporta como se espera.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a');
insert into public.perfiles (id, nombre, rol) values ('00000000-0000-0000-0000-00000000000a', 'Compañera Admin', 'admin');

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
    set constraints all immediate;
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

-- Feria del 19 al 22, todavía sin catálogo.
insert into public.ferias (id, nombre, fecha_inicio, fecha_fin)
values ('f0000000-0000-0000-0000-000000000001', 'Feria', '2026-12-19', '2026-12-22');

\echo '1. Dos promos de todo el catálogo el mismo día chocan aunque el catálogo esté vacío'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, '10% el 19', 'porcentaje', 'todo_catalogo',
  null, null, 10, null, true, null, array[(select id from public.feria_dias where fecha = '2026-12-19')]);
select t.debe_fallar($q$ select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, '20% siempre', 'porcentaje',
  'todo_catalogo', null, null, 20, null, true, null, '{}') $q$, 'aplican a todo el catálogo');
commit;

\echo '2. En días distintos sí pueden convivir'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', null, '20% el 20 y 21', 'porcentaje', 'todo_catalogo',
  null, null, 20, null, true, null,
  array[(select id from public.feria_dias where fecha = '2026-12-20'), (select id from public.feria_dias where fecha = '2026-12-21')]);
set constraints all immediate;
select t.igual((select count(*) from public.promociones), 2::bigint, 'dos promos guardadas');
commit;

\echo '3. Mover la feria no deja una promo de ciertos días valiendo todos los días'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
-- Del 20 al 23: el 19 sale, y "10% el 19" se quedaría sin días.
select t.debe_fallar($q$ update public.ferias set fecha_inicio = '2026-12-20', fecha_fin = '2026-12-23'
  where id = 'f0000000-0000-0000-0000-000000000001' $q$, 'quedarían fuera de la feria');
select t.igual((select count(*) from public.feria_dias), 4::bigint, 'los días siguen igual');
select t.igual((select count(*) from public.promocion_dias x join public.promociones p on p.id = x.promocion_id
  where p.nombre = '10% el 19'), 1::bigint, 'la promo conserva su día');
commit;

\echo '4. Si a la promo le queda algún día dentro, el cambio pasa y conserva ese día'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
delete from public.promociones where nombre = '10% el 19';
-- Del 21 al 24: el 20 sale; "20% el 20 y 21" se queda con el 21.
update public.ferias set fecha_inicio = '2026-12-21', fecha_fin = '2026-12-24' where id = 'f0000000-0000-0000-0000-000000000001';
set constraints all immediate;
select t.igual((select array_agg(d.fecha) from public.promocion_dias x join public.feria_dias d on d.id = x.feria_dia_id),
  array['2026-12-21'::date], 'solo queda el 21');
select t.igual((select count(*) from public.feria_dias), 4::bigint, 'del 21 al 24');
commit;

\echo '5. Una promo de todos los días no frena el cambio de fechas'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.guardar_promocion('f0000000-0000-0000-0000-000000000001', (select id from public.promociones where nombre = '20% el 20 y 21'),
  '20% siempre', 'porcentaje', 'todo_catalogo', null, null, 20, null, true, null, '{}');
update public.ferias set fecha_inicio = '2026-12-26', fecha_fin = '2026-12-27' where id = 'f0000000-0000-0000-0000-000000000001';
set constraints all immediate;
select t.igual((select count(*) from public.feria_dias), 2::bigint, 'del 26 al 27');
commit;

\echo 'OK promociones por día'
