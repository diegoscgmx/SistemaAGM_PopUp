"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, primerError, type Resultado } from "@/lib/admin/accion";

/** Córdobas por dólar, hasta 4 decimales (numeric(10,4) en la base). */
export async function guardarTasaDolar(tasa: number): Promise<Resultado> {
  const datos = z
    .number()
    .gt(1, "Escribe la tasa en córdobas por dólar, por ejemplo 36.62.")
    .lt(1000, "Esa tasa parece demasiado alta.")
    .refine((t) => Math.abs(Math.round(t * 10000) - t * 10000) < 1e-6, "La tasa admite hasta 4 decimales.")
    .safeParse(tasa);
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error, "Revisa la tasa.") };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.from("ajustes").update({ tasa_dolar: datos.data }).eq("id", true).select("tasa_dolar");
    if (error) return fallo(error);
    if (!data?.length) return { ok: false, mensaje: "No se encontró la fila de ajustes en la base." };
    refresh();
    return hecho;
  });
}
