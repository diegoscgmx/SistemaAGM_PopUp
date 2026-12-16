-- Tasa de cambio del dólar para la calculadora de la caja.
-- Es solo informativa: las ventas se registran siempre en córdobas.
-- Una sola fila; la cambia la admin (por ahora desde el panel de Supabase).

create table public.ajustes (
  id boolean primary key default true check (id),
  tasa_dolar numeric(10, 4) not null default 36.62 check (tasa_dolar > 0),
  actualizado_en timestamptz not null default now()
);

insert into public.ajustes default values;

create or replace function privado.tocar_ajustes() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

create trigger t_ajustes_actualizado before update on public.ajustes
  for each row execute function privado.tocar_ajustes();

alter table public.ajustes enable row level security;

create policy ajustes_select on public.ajustes for select to authenticated
  using ((select public.es_usuario_activo()));
create policy ajustes_admin on public.ajustes for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

revoke all on function privado.tocar_ajustes() from public, anon, authenticated;
revoke all on public.ajustes from anon, authenticated;
grant select on public.ajustes to authenticated;
grant update (tasa_dolar) on public.ajustes to authenticated;
grant select, update on public.ajustes to service_role;

-- Método de pago "dolares" (efectivo en US$, el cambio se da en córdobas).
-- Se agrega aquí y se usa en la migración siguiente: un valor nuevo de enum
-- no se puede usar en la misma transacción en que se crea.
alter type public.metodo_pago add value if not exists 'dolares';
