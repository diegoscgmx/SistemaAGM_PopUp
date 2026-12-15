-- Escenarios de prueba de la migración. Se ejecuta con psql sobre una BD con
-- 00_stub_supabase.sql + la migración. Cada bloque falla con ERROR si algo no
-- se comporta como se espera. Resultado esperado: "TODAS LAS PRUEBAS OK".
\set ON_ERROR_STOP 1
\set QUIET 1

-- Usuarios fijos para las pruebas
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),  -- admin
  ('00000000-0000-0000-0000-00000000000b'),  -- vendedor
  ('00000000-0000-0000-0000-00000000000c');  -- vendedor desactivado
insert into public.perfiles (id, nombre, rol, activo) values
  ('00000000-0000-0000-0000-00000000000a', 'Compañera Admin', 'admin', true),
  ('00000000-0000-0000-0000-00000000000b', 'Diego', 'vendedor', true),
  ('00000000-0000-0000-0000-00000000000c', 'Ex vendedor', 'vendedor', false);

-- Helpers de prueba (fuera de la migración)
create schema t;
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
create function t.igual(p_real anyelement, p_esperado anyelement, p_que text) returns void language plpgsql as $$
begin
  if p_real is distinct from p_esperado then
    raise exception '% => esperado %, real %', p_que, p_esperado, p_real;
  end if;
end $$;
grant usage on schema t to anon, authenticated, service_role;
grant execute on all functions in schema t to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
\echo '1. Admin crea feria de 2 días, catálogo y promociones'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';

insert into public.ferias (id, nombre, fecha_inicio, fecha_fin)
values ('f0000000-0000-0000-0000-000000000001', 'Feria Navideña', '2026-12-19', '2026-12-20');
select t.igual((select count(*) from public.feria_dias where feria_id = 'f0000000-0000-0000-0000-000000000001'), 2::bigint, 'días creados');

insert into public.productos (id, codigo, nombre) values
  ('a0000000-0000-0000-0000-000000000001', '01-0078', 'Pulsera permanente oro'),
  ('a0000000-0000-0000-0000-000000000002', '01-0079', 'Pulsera permanente plata'),
  ('a0000000-0000-0000-0000-000000000003', '02-0001', 'Aretes perla'),
  ('a0000000-0000-0000-0000-000000000004', '03-0001', 'Collar');
insert into public.feria_productos (id, feria_id, producto_id, precio_centavos) values
  ('b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 90000),
  ('b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 70000),
  ('b0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 45050),
  ('b0000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 120000);

-- 2x1 en pulseras (se pueden mezclar oro y plata)
insert into public.promociones (id, feria_id, nombre, tipo, lleva, paga)
values ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', '2x1 pulseras', 'nxm', 2, 1);
insert into public.promocion_productos (promocion_id, feria_producto_id, feria_id) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001');
-- 10% en aretes
insert into public.promociones (id, feria_id, nombre, tipo, porcentaje)
values ('c0000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000001', '10% aretes', 'porcentaje', 10);
insert into public.promocion_productos (promocion_id, feria_producto_id, feria_id) values
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000001');
commit;

\echo '2. No se permiten dos promos activas sobre el mismo producto el mismo día'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$
  insert into public.promociones (feria_id, nombre, tipo, alcance, porcentaje)
  values ('f0000000-0000-0000-0000-000000000001', '5% todo', 'porcentaje', 'todo_catalogo', 5);
  set constraints all immediate;
$q$, 'dos promociones activas');
commit;

\echo '3. Parámetros de promo inválidos se rechazan'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$
  insert into public.promociones (feria_id, nombre, tipo, lleva, paga)
  values ('f0000000-0000-0000-0000-000000000001', 'malo', 'nxm', 2, 2)
$q$, 'parametros_segun_tipo');
commit;

\echo '4. Vendedor no puede vender si el día no está abierto; vendedor no abre caja'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$
  select public.abrir_dia((select id from public.feria_dias limit 1))
$q$, 'Solo un administrador');
commit;

\echo '5. Admin abre el día 1'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.abrir_dia(id) from public.feria_dias where fecha = '2026-12-19';
select t.debe_fallar($q$
  select public.abrir_dia(id) from public.feria_dias where fecha = '2026-12-20'
$q$, 'Ya hay otro día');
commit;

\echo '6. Vendedor ve catálogo de la feria en curso pero NO ve ventas ni resumen'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.igual((select count(*) from public.feria_productos), 4::bigint, 'vendedor ve catálogo');
select t.igual((select count(*) from public.promociones), 2::bigint, 'vendedor ve promos');
select t.igual((select count(*) from public.feria_dias), 1::bigint, 'vendedor solo ve el día abierto');
commit;

\echo '7. Venta con 2x1 mezclado + pago dividido efectivo/tarjeta, con cambio'
-- oro 900 + plata 700 => gratis la más barata (700). Aretes 450.50 x2 = 901.00 - 10% = 90.10
-- subtotal 900+700+901 = 2501.00 ; descuento 700 + 90.10 = 790.10 ; total 1710.90
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
create temp table r as
select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'),
  'e0000000-0000-0000-0000-000000000001',
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":1},
    {"feria_producto_id":"b0000000-0000-0000-0000-000000000002","cantidad":1},
    {"feria_producto_id":"b0000000-0000-0000-0000-000000000003","cantidad":2}]',
  '[{"metodo":"tarjeta","monto_centavos":85545,"tarjeta_ultimos4":"4321"},
    {"metodo":"efectivo","monto_centavos":85545,"efectivo_recibido_centavos":100000}]',
  171090) as res;
select t.igual((select (res->>'total_centavos')::bigint from r), 171090::bigint, 'total');
select t.igual((select (res->>'descuento_centavos')::bigint from r), 79010::bigint, 'descuento');
select t.igual((select (res->>'cambio_centavos')::bigint from r), 14455::bigint, 'cambio');
select t.igual((select (res->>'numero')::int from r), 1, 'número de venta');
-- El vendedor no puede leer la venta que acaba de registrar
select t.igual((select count(*) from public.ventas), 0::bigint, 'vendedor no ve ventas');
select t.igual((select count(*) from public.v_resumen_dia), 0::bigint, 'vendedor no ve resumen');
commit;

\echo '8. Reintento con la misma clave no duplica la venta'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.igual((select (public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'),
  'e0000000-0000-0000-0000-000000000001', '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":120000,"efectivo_recibido_centavos":120000}]', 120000) ->> 'repetida')::boolean), true, 'idempotencia');
commit;

\echo '9. 2x1 con 3 unidades: solo un grupo completo; 4 unidades: dos gratis'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
-- 3 oro (900 c/u) => paga 1800
select t.igual((select (public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":3}]',
  '[{"metodo":"transferencia","monto_centavos":180000,"referencia":"BAC-998877"}]', 180000) ->> 'total_centavos')::bigint),
  180000::bigint, '2x1 con 3 unidades');
-- 2 oro + 2 plata => orden 900,900,700,700 => gratis una de 900 y una de 700 => paga 1600
select t.igual((select (public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000001","cantidad":2},
    {"feria_producto_id":"b0000000-0000-0000-0000-000000000002","cantidad":2}]',
  '[{"metodo":"efectivo","monto_centavos":160000,"efectivo_recibido_centavos":200000}]', 160000) ->> 'cambio_centavos')::bigint),
  40000::bigint, '2x1 con 4 unidades mezcladas, cambio');
commit;

\echo '10. Validaciones de venta'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":100000,"efectivo_recibido_centavos":100000}]', 120000) $q$,
  'Los pagos suman');
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":120000,"efectivo_recibido_centavos":120000}]', 99999) $q$,
  'El total cambió');
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"tarjeta","monto_centavos":120000,"tarjeta_ultimos4":"12a4"}]', 120000) $q$,
  'ultimos4_validos');
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":120000,"efectivo_recibido_centavos":100000}]', 120000) $q$,
  'efectivo_suficiente');
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"transferencia","monto_centavos":120000}]', 120000) $q$,
  'datos_segun_metodo');
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(), '[]',
  '[{"metodo":"efectivo","monto_centavos":1,"efectivo_recibido_centavos":1}]', 1) $q$,
  'no tiene productos');
-- Escribir directo en tablas de ventas está prohibido
select t.debe_fallar($q$ insert into public.anulaciones (venta_id, motivo, anulada_por)
  select id, 'me equivoqué', '00000000-0000-0000-0000-00000000000b' from public.ventas limit 1 $q$,
  'permission denied');
commit;

\echo '11. Vendedor desactivado no puede vender'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c"}';
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where estado = 'abierto'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":120000,"efectivo_recibido_centavos":120000}]', 120000) $q$,
  'No autorizado');
commit;

\echo '12. Vendedor no puede anular; admin sí, con motivo'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.anular_venta(gen_random_uuid(), 'motivo largo') $q$, 'Solo un administrador');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.anular_venta((select id from public.ventas where numero = 2), 'Cliente se arrepintió');
select t.debe_fallar($q$ select public.anular_venta((select id from public.ventas where numero = 2), 'otra vez') $q$, 'ya estaba anulada');
commit;

\echo '13. Las ventas no se pueden editar ni borrar, ni siquiera con service_role'
begin;
set local role service_role;
select t.debe_fallar($q$ update public.ventas set descuento_centavos = 0 $q$, 'solo inserción');
select t.debe_fallar($q$ delete from public.venta_pagos $q$, 'solo inserción');
commit;

\echo '14. Resumen y cierre del día (admin)'
-- Ventas válidas: #1 (1710.90: 855.45 tarjeta + 855.45 efectivo) y #3 (1600 efectivo). #2 anulada.
-- Efectivo esperado = 3500 + 855.45 + 1600 = 5955.45
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.igual((select total_centavos from public.v_resumen_dia where estado = 'abierto'), 331090::numeric, 'total del día');
select t.igual((select ventas_anuladas from public.v_resumen_dia where estado = 'abierto'), 1::bigint, 'anuladas');
select t.igual((select efectivo_esperado_centavos from public.v_resumen_dia where estado = 'abierto'), 595545::numeric, 'efectivo esperado');
select t.igual((select (public.cerrar_dia(feria_dia_id, 595000) ->> 'diferencia_centavos')::bigint
                from public.v_resumen_dia where estado = 'abierto'), -545::bigint, 'diferencia (faltan C$5.45)');
commit;

\echo '15. Día cerrado: no se vende ni se anula; reabrir requiere motivo'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ select public.registrar_venta(
  (select id from public.feria_dias where fecha = '2026-12-19'), gen_random_uuid(),
  '[{"feria_producto_id":"b0000000-0000-0000-0000-000000000004","cantidad":1}]',
  '[{"metodo":"efectivo","monto_centavos":120000,"efectivo_recibido_centavos":120000}]', 120000) $q$,
  'no está abierto');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$ select public.anular_venta((select id from public.ventas where numero = 1), 'error de cobro') $q$, 'está cerrado');
select t.debe_fallar($q$ select public.reabrir_dia((select id from public.feria_dias where fecha = '2026-12-19'), '') $q$, 'motivo');
commit;

\echo '16. Una promo usada no cambia sus reglas, pero sí se puede desactivar'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$ update public.promociones set paga = 1, lleva = 3 where id = 'c0000000-0000-0000-0000-000000000001' $q$, 'ya se usó');
update public.promociones set activa = false where id = 'c0000000-0000-0000-0000-000000000001';
commit;

\echo '17. Exportación base para facturar (producto, cantidad, totales)'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.igual((select cantidad from public.v_facturacion_dia where codigo = '01-0078'), 3::bigint, 'pulseras oro facturadas (1 + 2, sin la anulada)');
commit;

\echo '18. Duplicar catálogo y copiar promociones a otra feria'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
insert into public.ferias (id, nombre, fecha_inicio, fecha_fin)
values ('f0000000-0000-0000-0000-000000000002', 'Feria Enero', '2027-01-10', '2027-01-10');
select t.igual(public.duplicar_catalogo('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'), 4, 'productos copiados');
select t.igual(public.copiar_promociones('f0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'), 1, 'promos activas copiadas');
select t.igual((select count(*) from public.promocion_productos where feria_id = 'f0000000-0000-0000-0000-000000000002'), 1::bigint, 'productos de la promo copiada');
commit;

\echo '19. No se puede dejar el sistema sin admin'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$ update public.perfiles set activo = false where id = '00000000-0000-0000-0000-00000000000a'; set constraints all immediate; $q$, 'al menos un administrador');
commit;

\echo '20. Vendedor no ve auditoría; admin sí'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.igual((select count(*) from public.auditoria), 0::bigint, 'vendedor sin auditoría');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.igual((select count(*) > 0 from public.auditoria where tabla = 'anulaciones'), true, 'anulación auditada');
commit;

\echo '21. Un usuario anónimo no ve nada'
begin;
set local role anon;
select t.debe_fallar($q$ select count(*) from public.productos $q$, 'permission denied');
select t.debe_fallar($q$ select public.registrar_venta(null, null, null, null, null) $q$, 'permission denied');
commit;

\echo '22. No se pueden quitar de la feria fechas que ya tuvieron caja'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.debe_fallar($q$ update public.ferias set fecha_inicio = '2026-12-20' where id = 'f0000000-0000-0000-0000-000000000001' $q$, 'No se pueden quitar fechas');
commit;

\echo '23. El servidor (service_role) crea perfiles y lleva los intentos de PIN'
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000d');
begin;
set local role service_role;
insert into public.perfiles (id, nombre, rol) values ('00000000-0000-0000-0000-00000000000d', 'Nueva vendedora', 'vendedor');
insert into privado.intentos_pin (perfil_id, fallidos) values ('00000000-0000-0000-0000-00000000000d', 1);
select t.igual((select fallidos from privado.intentos_pin where perfil_id = '00000000-0000-0000-0000-00000000000d'), 1::smallint, 'intentos de PIN');
commit;

\echo '24. El vendedor no puede tocar catálogo, perfiles ni intentos de PIN'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.debe_fallar($q$ insert into public.productos (codigo, nombre) values ('X-1', 'Pirata') $q$, 'row-level security');
select t.debe_fallar($q$ select count(*) from privado.intentos_pin $q$, 'permission denied');
update public.perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000b';
select t.igual((select rol from public.perfiles where id = '00000000-0000-0000-0000-00000000000b'), 'vendedor'::public.rol_usuario, 'vendedor no se sube a admin');
commit;

\echo 'TODAS LAS PRUEBAS OK'
