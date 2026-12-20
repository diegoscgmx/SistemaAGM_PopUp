-- Cierre de caja: si los córdobas o los dólares no cuadran, hay que escribir
-- por qué (al menos 5 caracteres). La firma no cambia, así que se conservan
-- los permisos de 20261215030000_pago_dolares (execute solo a authenticated).

create or replace function public.cerrar_dia(
  p_feria_dia_id uuid,
  p_efectivo_contado_centavos bigint,
  p_notas text default null,
  p_dolares_contados_centavos bigint default 0
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_dia      public.feria_dias%rowtype;
  v_esperado bigint;
  v_dolares  bigint;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede cerrar la caja' using errcode = '42501';
  end if;
  select * into v_dia from public.feria_dias where id = p_feria_dia_id for update;
  if not found or v_dia.estado <> 'abierto' then
    raise exception 'Ese día no tiene la caja abierta' using errcode = 'P0001';
  end if;
  if p_efectivo_contado_centavos is null or p_efectivo_contado_centavos < 0 then
    raise exception 'Indica el efectivo contado en caja' using errcode = 'P0001';
  end if;
  if p_dolares_contados_centavos is null or p_dolares_contados_centavos < 0 then
    raise exception 'Indica los dólares contados en caja' using errcode = 'P0001';
  end if;

  -- Córdobas: fondo + lo cobrado en efectivo C$ − el cambio dado por pagos en dólares.
  -- Dólares: todo lo recibido en US$.
  select v_dia.fondo_caja_centavos
           + coalesce(sum(p.monto_centavos) filter (where p.metodo = 'efectivo'), 0)
           - coalesce(sum(p.cambio_centavos) filter (where p.metodo = 'dolares'), 0),
         coalesce(sum(p.dolares_recibidos_centavos), 0)
    into v_esperado, v_dolares
  from public.ventas v
  join public.venta_pagos p on p.venta_id = v.id and p.metodo in ('efectivo', 'dolares')
  where v.feria_dia_id = v_dia.id
    and not exists (select 1 from public.anulaciones a where a.venta_id = v.id);
  v_esperado := coalesce(v_esperado, v_dia.fondo_caja_centavos);
  v_dolares  := coalesce(v_dolares, 0);

  -- Si alguna moneda no cuadra, el motivo es obligatorio. Se revisa aquí con el
  -- esperado real: si entró una venta mientras se contaba, también se exige.
  if (p_efectivo_contado_centavos <> v_esperado or p_dolares_contados_centavos <> v_dolares)
     and char_length(btrim(coalesce(p_notas, ''))) < 5 then
    raise exception 'La caja no cuadra: escribe por qué antes de cerrarla' using errcode = 'P0001';
  end if;

  update public.feria_dias
     set estado = 'cerrado', cerrado_en = now(), cerrado_por = auth.uid(),
         efectivo_esperado_centavos = v_esperado,
         efectivo_contado_centavos = p_efectivo_contado_centavos,
         dolares_esperados_centavos = v_dolares,
         dolares_contados_centavos = p_dolares_contados_centavos,
         notas_cierre = nullif(btrim(p_notas), '')
   where id = p_feria_dia_id;

  return jsonb_build_object('efectivo_esperado_centavos', v_esperado,
                            'efectivo_contado_centavos', p_efectivo_contado_centavos,
                            'diferencia_centavos', p_efectivo_contado_centavos - v_esperado,
                            'dolares_esperados_centavos', v_dolares,
                            'dolares_contados_centavos', p_dolares_contados_centavos,
                            'diferencia_dolares_centavos', p_dolares_contados_centavos - v_dolares);
end $$;
