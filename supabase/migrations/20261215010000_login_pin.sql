-- =============================================================================
-- Login de vendedores con PIN: bloqueo tras 5 intentos fallidos (15 min).
--
-- privado.intentos_pin no está expuesto por la API (el esquema privado no se
-- publica), así que el servidor Next.js usa estas dos funciones. Solo las puede
-- ejecutar service_role: ni el navegador ni un usuario autenticado las ven.
-- =============================================================================

-- ¿Está bloqueado? Devuelve hasta cuándo, o null si puede intentar.
create function public.pin_bloqueado_hasta(p_perfil_id uuid)
returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select i.bloqueado_hasta
  from privado.intentos_pin i
  where i.perfil_id = p_perfil_id and i.bloqueado_hasta > now()
$$;

-- Registra el resultado de un intento.
--   éxito  -> borra el contador.
--   fallo  -> suma 1; al llegar a 5 bloquea 15 minutos y reinicia el contador.
-- Devuelve {"restantes": int, "bloqueado_hasta": timestamptz|null}.
create function public.pin_registrar_intento(p_perfil_id uuid, p_exito boolean)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  c_max   constant smallint := 5;
  v_fila  privado.intentos_pin%rowtype;
begin
  if p_exito then
    delete from privado.intentos_pin where perfil_id = p_perfil_id;
    return jsonb_build_object('restantes', c_max, 'bloqueado_hasta', null);
  end if;

  insert into privado.intentos_pin as i (perfil_id, fallidos)
  values (p_perfil_id, 1)
  on conflict (perfil_id) do update
    set fallidos = case
          -- Si el bloqueo anterior ya venció, se empieza a contar de nuevo.
          when i.bloqueado_hasta is not null and i.bloqueado_hasta <= now() then 1
          else i.fallidos + 1
        end,
        bloqueado_hasta = case
          when i.bloqueado_hasta is not null and i.bloqueado_hasta <= now() then null
          else i.bloqueado_hasta
        end
  returning * into v_fila;

  if v_fila.fallidos >= c_max then
    update privado.intentos_pin
       set fallidos = 0, bloqueado_hasta = now() + interval '15 minutes'
     where perfil_id = p_perfil_id
    returning * into v_fila;
    return jsonb_build_object('restantes', 0, 'bloqueado_hasta', v_fila.bloqueado_hasta);
  end if;

  return jsonb_build_object('restantes', c_max - v_fila.fallidos, 'bloqueado_hasta', null);
end $$;

revoke all on function public.pin_bloqueado_hasta(uuid) from public, anon, authenticated;
revoke all on function public.pin_registrar_intento(uuid, boolean) from public, anon, authenticated;
grant execute on function public.pin_bloqueado_hasta(uuid) to service_role;
grant execute on function public.pin_registrar_intento(uuid, boolean) to service_role;
