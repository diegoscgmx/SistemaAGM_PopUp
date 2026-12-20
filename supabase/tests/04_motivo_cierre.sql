-- Escenarios de la migración 20261219000000_motivo_cierre (cerrar_dia exige motivo si no cuadra).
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


\echo '1. Si los córdobas no cuadran, no se cierra sin motivo; con motivo, sí'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.abrir_dia((select id from public.feria_dias where fecha = '2026-12-19'), 350000);
-- Sin ventas: deben estar el fondo (C$3,500) y US$0.
select t.debe_fallar($q$ select public.cerrar_dia((select id from public.feria_dias where fecha = '2026-12-19'), 345000, null, 0) $q$,
  'escribe por qué');
select t.debe_fallar($q$ select public.cerrar_dia((select id from public.feria_dias where fecha = '2026-12-19'), 345000, '  ok  ', 0) $q$,
  'escribe por qué');
select t.igual((public.cerrar_dia((select id from public.feria_dias where fecha = '2026-12-19'), 345000, ' Cambio mal dado ', 0)
  ->> 'diferencia_centavos')::bigint, -5000::bigint, 'cerró con faltante');
select t.igual((select notas_cierre from public.feria_dias where fecha = '2026-12-19'), 'Cambio mal dado', 'motivo guardado sin espacios');
commit;

\echo '2. Si solo los dólares no cuadran, también se exige el motivo'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.abrir_dia((select id from public.feria_dias where fecha = '2026-12-20'), 350000);
select t.debe_fallar($q$ select public.cerrar_dia((select id from public.feria_dias where fecha = '2026-12-20'), 350000, '', 1000) $q$,
  'escribe por qué');
commit;

\echo '3. Si las dos cuadran, el motivo no hace falta'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select t.igual((public.cerrar_dia((select id from public.feria_dias where fecha = '2026-12-20'), 350000, '', 0)
  ->> 'diferencia_centavos')::bigint, 0::bigint, 'cerró cuadrada');
select t.igual((select notas_cierre from public.feria_dias where fecha = '2026-12-20'), null::text, 'notas vacías quedan en null');
commit;

\echo 'OK motivo de cierre'
