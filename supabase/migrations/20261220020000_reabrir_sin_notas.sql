-- Reabrir un día ahora también borra las notas del cierre.
--
-- Mientras la caja está abierta, el vendedor puede leer la fila del día (la
-- necesita para vender), y antes eso incluía notas_cierre: el motivo que la
-- admin escribió cuando el efectivo no cuadró. Al reabrir, ese motivo ya no
-- describe nada (el día se vuelve a cerrar con uno nuevo) y no tiene por qué
-- verlo el vendedor. No se pierde: la auditoría de REABRIR_DIA guarda la fila
-- completa como estaba antes de reabrir.
--
-- Misma firma que 20261215030000_pago_dolares: create or replace conserva los permisos.

create or replace function public.reabrir_dia(p_feria_dia_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia public.feria_dias%rowtype;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede reabrir la caja' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Indica el motivo de la reapertura' using errcode = 'P0001';
  end if;
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'cerrado' then
    raise exception 'Ese día no está cerrado' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.feria_dias where estado = 'abierto') then
    raise exception 'Ya hay otro día con la caja abierta. Ciérralo primero.' using errcode = 'P0001';
  end if;

  insert into public.auditoria (actor_id, tabla, accion, registro_id, antes, despues)
  values (auth.uid(), 'feria_dias', 'REABRIR_DIA', p_feria_dia_id::text,
          to_jsonb(v_dia), jsonb_build_object('motivo', btrim(p_motivo)));

  update public.feria_dias
     set estado = 'abierto', cerrado_en = null, cerrado_por = null,
         efectivo_esperado_centavos = null, efectivo_contado_centavos = null,
         dolares_esperados_centavos = null, dolares_contados_centavos = null,
         notas_cierre = null
   where id = p_feria_dia_id;
end $$;
