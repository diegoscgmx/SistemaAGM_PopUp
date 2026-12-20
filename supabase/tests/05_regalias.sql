-- Escenarios de la migración 20261220000000_regalias (productos y ventas a precio 0).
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
  ('a0000000-0000-0000-0000-000000000003', 'REG', 'Bolsita de regalo');
-- Oro C$900, aretes C$450 y la regalía a C$0 (antes, el catálogo no aceptaba 0).
insert into public.feria_productos (id, feria_id, producto_id, precio_centavos) values
  ('b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 90000),
  ('b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 45000),
  ('b0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 0);
-- 2x1 en todo el catálogo: la regalía no debe contar para el grupo.
insert into public.promociones (feria_id, nombre, tipo, alcance, lleva, paga)
values ('f0000000-0000-0000-0000-000000000001', '2x1 todo', 'nxm', 'todo_catalogo', 2, 1);
update public.feria_dias set estado = 'abierto', abierto_en = now(), fondo_caja_centavos = 350000
 where feria_id = 'f0000000-0000-0000-0000-000000000001' and fecha = '2026-12-19';

\echo '1. Una venta de solo regalías se registra con total 0 y sin pagos'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare
  r jsonb;
  dia uuid := (select id from public.feria_dias where estado = 'abierto');
begin
  r := public.registrar_venta(dia, gen_random_uuid(), '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000003","cantidad":2}]', '[]', 0);
  perform t.igual((r ->> 'total_centavos')::bigint, 0::bigint, 'total 0');
  perform t.igual((r ->> 'cambio_centavos')::bigint, 0::bigint, 'sin cambio');
end $$;
commit;

\echo '2. La regalía no cuenta para el 2x1 y no cambia lo que se cobra'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
do $$
declare
  r jsonb;
  dia uuid := (select id from public.feria_dias where estado = 'abierto');
begin
  r := public.registrar_venta(dia, gen_random_uuid(),
    '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1},{"feria_producto_id":"b0000000-0000-0000-0000-000000000003","cantidad":1}]',
    '[{"metodo":"efectivo","monto_centavos":90000,"efectivo_recibido_centavos":90000}]', 90000);
  perform t.igual((r ->> 'descuento_centavos')::bigint, 0::bigint, 'sin descuento');
  -- Con dos productos con precio sí aplica el 2x1 (la regalía no estorba).
  r := public.registrar_venta(dia, gen_random_uuid(),
    '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1},{"feria_producto_id":"b0000000-0000-0000-0000-000000000002","cantidad":1},{"feria_producto_id":"b0000000-0000-0000-0000-000000000003","cantidad":1}]',
    '[{"metodo":"efectivo","monto_centavos":90000,"efectivo_recibido_centavos":90000}]', 90000);
  perform t.igual((r ->> 'descuento_centavos')::bigint, 45000::bigint, '2x1 entre oro y aretes');
end $$;
commit;

\echo '3. Si hay algo que cobrar, sigue exigiendo pagos; si no, no acepta pagos'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.registrar_venta((select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1}]', '[]', 90000) $q$, 'no tiene pagos');
select t.debe_fallar($q$ select public.registrar_venta((select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000003","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":100,"efectivo_recibido_centavos":100}]', 0) $q$, 'Los pagos suman');
commit;

\echo '4. Una venta con precio no puede quedar en 0 por descuentos, y no hay precios negativos'
begin;
select t.debe_fallar($q$ insert into public.ventas (feria_id, feria_dia_id, numero, clave_idempotencia, vendedor_id, subtotal_centavos, descuento_centavos)
  select feria_id, id, 99, gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', 90000, 90000 from public.feria_dias where estado = 'abierto' $q$,
  'total_positivo');
select t.debe_fallar($q$ update public.feria_productos set precio_centavos = -1 where id = 'b0000000-0000-0000-0000-000000000003' $q$,
  'precio_centavos_check');
commit;

\echo '5. El cierre cuenta bien un día con regalías (no suman al efectivo)'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
-- La administradora ve la venta de regalías: línea a C$0, sin pagos y sin promo.
select t.igual((select count(*) from public.ventas where total_centavos = 0), 1::bigint, 'una venta de total 0');
select t.igual((select count(*) from public.venta_pagos p join public.ventas v on v.id = p.venta_id where v.total_centavos = 0),
  0::bigint, 'sin pagos');
select t.igual((select count(*) from public.venta_lineas where precio_unitario_centavos = 0 and promocion_id is null),
  3::bigint, 'las 3 líneas de regalía, a C$0 y sin promo');
select t.igual((select sum(cantidad) from public.v_facturacion_dia where codigo = 'REG'), 4::numeric, 'regalías en la lista para facturar');
select t.igual((select efectivo_esperado_centavos from public.v_resumen_dia where estado = 'abierto'), 530000::numeric, 'fondo + 900 + 900');
commit;

\echo 'OK regalías'
