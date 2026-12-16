-- Escenarios de la migración 20261216000000_endurecimiento. Se ejecuta con psql
-- sobre una BD con 00_stub_supabase.sql + TODAS las migraciones.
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
  ('a0000000-0000-0000-0000-000000000002', 'P2', 'Aretes');
insert into public.feria_productos (id, feria_id, producto_id, precio_centavos) values
  ('b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 90000),
  ('b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 45000);
\echo '1. El quinto intento de PIN se prueba y el sexto se rechaza'
begin;
set local role service_role;
do $$
declare r jsonb; id uuid := '00000000-0000-0000-0000-00000000000b';
begin
  for i in 1..5 loop
    r := public.pin_reservar_intento(id);
    perform t.igual((r ->> 'permitido')::boolean, true, 'intento ' || i);
    perform t.igual((r ->> 'restantes')::int, 5 - i, 'restantes ' || i);
  end loop;
  perform t.igual(r ->> 'bloqueado_hasta' is not null, true, 'quedó bloqueado');
  perform t.igual((public.pin_reservar_intento(id) ->> 'permitido')::boolean, false, 'sexto');
  -- Devolver uno (Supabase no respondió) vuelve a dejar intentar.
  perform public.pin_devolver_intento(id);
  perform t.igual((public.pin_reservar_intento(id) ->> 'permitido')::boolean, true, 'tras devolver');
  -- Acertar borra todo.
  perform public.pin_registrar_intento(id, true);
  perform t.igual((public.pin_reservar_intento(id) ->> 'restantes')::int, 4, 'tras acertar');
  perform public.pin_registrar_intento(id, true);
end $$;
commit;

\echo '2. El navegador no puede llamar las funciones del PIN'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.pin_reservar_intento('00000000-0000-0000-0000-00000000000b') $q$, 'permission denied');
select t.debe_fallar($q$ select public.pin_devolver_intento('00000000-0000-0000-0000-00000000000b') $q$, 'permission denied');
commit;

update public.feria_dias set estado = 'abierto', abierto_en = now()
 where feria_id = 'f0000000-0000-0000-0000-000000000001' and fecha = '2026-12-19';

\echo '3. Un reintento devuelve lo guardado, aunque el ticket haya cambiado o el día cerrado'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare
  r jsonb; dia uuid;
  clave uuid := 'd0000000-0000-0000-0000-000000000001';
  una jsonb := '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1}]';
  dos jsonb := '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1},{"feria_producto_id":"b0000000-0000-0000-0000-000000000002","cantidad":1}]';
  pago jsonb := '[{"metodo":"efectivo","monto_centavos":90000,"efectivo_recibido_centavos":100000}]';
begin
  select id into dia from public.feria_dias where estado = 'abierto';
  begin
    perform public.registrar_venta(dia, clave, una, pago, null);
    raise exception 'un total nulo no debe aceptarse';
  exception when others then
    perform t.igual(position('El total cambió' in sqlerrm) > 0, true, 'total nulo: ' || sqlerrm);
  end;
  r := public.registrar_venta(dia, clave, una, pago, 90000);
  perform t.igual((r ->> 'repetida')::boolean, false, 'primera');
  r := public.registrar_venta(dia, clave, dos, pago, 135000);
  perform t.igual((r ->> 'repetida')::boolean, true, 'reintento');
  perform t.igual(jsonb_array_length(r -> 'lineas'), 1, 'líneas guardadas');
  perform t.igual((r ->> 'cambio_centavos')::bigint, 10000::bigint, 'cambio original');
end $$;
commit;

update public.feria_dias set estado = 'cerrado', cerrado_en = now(), efectivo_contado_centavos = 0, efectivo_esperado_centavos = 0
 where estado = 'abierto';
create temp table dia_cerrado as select id from public.feria_dias where estado = 'cerrado';
grant select on dia_cerrado to authenticated;
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.igual((public.registrar_venta(id, 'd0000000-0000-0000-0000-000000000001', '[]', '[]', 0) ->> 'repetida')::boolean, true, 'reintento con día cerrado') from dia_cerrado;
select t.debe_fallar(format('select public.registrar_venta(%L, gen_random_uuid(), ''[]'', ''[]'', 0)', id), 'no está abierto') from dia_cerrado;
commit;

\echo '4. Quitar los días de una promo no puede crear solapes'
begin;
insert into public.promociones (id, feria_id, nombre, tipo, porcentaje) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'sábado', 'porcentaje', 10),
  ('c0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'domingo', 'porcentaje', 20);
insert into public.promocion_dias (promocion_id, feria_dia_id, feria_id)
select case when fecha = '2026-12-19' then 'c0000000-0000-0000-0000-000000000001'::uuid
            else 'c0000000-0000-0000-0000-000000000002'::uuid end, id, feria_id
  from public.feria_dias;
insert into public.promocion_productos (promocion_id, feria_producto_id, feria_id) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001');
commit;
select t.debe_fallar($q$
  delete from public.promocion_dias where promocion_id = 'c0000000-0000-0000-0000-000000000001';
  set constraints all immediate;
$q$, 'dos promociones activas');

\echo 'TODAS LAS PRUEBAS DE ENDURECIMIENTO OK'
