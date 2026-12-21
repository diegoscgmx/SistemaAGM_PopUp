-- Escenarios de la migración 20261220020000_reabrir_sin_notas.
-- Se ejecuta con psql sobre una BD con 00_stub_supabase.sql + TODAS las migraciones.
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
grant usage on schema t to anon, authenticated, service_role;
grant execute on all functions in schema t to anon, authenticated, service_role;

insert into public.ferias (id, nombre, fecha_inicio, fecha_fin)
values ('f0000000-0000-0000-0000-000000000001', 'Feria', '2026-12-19', '2026-12-19');

\echo '1. Al reabrir, el vendedor ya no ve el motivo del descuadre; la auditoría sí lo guarda'
begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select public.abrir_dia((select id from public.feria_dias), 350000);
select public.cerrar_dia((select id from public.feria_dias), 340000, 'Faltaron C$100 del cambio', 0);
select public.reabrir_dia((select id from public.feria_dias), 'Faltó registrar una venta');
select t.igual((select notas_cierre from public.feria_dias), null::text, 'notas borradas al reabrir');
select t.igual((select antes ->> 'notas_cierre' from public.auditoria where accion = 'REABRIR_DIA'),
  'Faltaron C$100 del cambio', 'la auditoría conserva las notas');
commit;

begin;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
select t.igual((select count(*) from public.feria_dias where notas_cierre is not null), 0::bigint, 'el vendedor no ve notas');
commit;

\echo 'OK reabrir sin notas'
