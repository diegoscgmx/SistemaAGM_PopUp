-- =============================================================================
-- Cambio en dólares sin centavos de redondeo (16 dic 2026).
--
-- Al cobrar en US$, la tablet pide los dólares MÍNIMOS que alcanzan
-- (C$990 a 36.62 → US$27.04 = C$990.20). Esos C$0.20 son redondeo de la
-- conversión, no cambio: nadie se los entrega al cliente. Antes la columna
-- calculada los contaba como cambio y el cuadre de córdobas esperaba C$0.20
-- menos de lo que de verdad hay en la caja.
--
-- Regla: si con un centavo de dólar menos ya no alcanzaba, el pago es
-- "completo" y el cambio es 0. Si el cliente da de más (US$30 por C$990),
-- el cambio sigue siendo la diferencia completa (C$108.60).
-- La regla de no aceptar pagos cortos no cambia (round(US$ × tasa) ≥ monto).
-- La tablet usa la misma regla (evaluarPagos en src/lib/venta/calculo.ts).
-- =============================================================================

alter table public.venta_pagos alter column cambio_centavos set expression as (
  case
    when efectivo_recibido_centavos is not null then efectivo_recibido_centavos - monto_centavos
    when round((dolares_recibidos_centavos - 1) * tasa_dolar) < monto_centavos then 0
    else round(dolares_recibidos_centavos * tasa_dolar)::bigint - monto_centavos
  end
);
