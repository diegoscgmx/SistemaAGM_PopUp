"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, listo, type Resultado } from "@/lib/admin/accion";

const id = z.uuid();
const centavos = z.number().int().min(0).max(99_999_999_99);
const motivo = z.string().trim().min(5, "Escribe un motivo de al menos 5 caracteres.").max(300, "El motivo admite hasta 300 caracteres.");

function primerError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Revisa los datos.";
}

export async function abrirDia(diaId: string, fondoCentavos: number): Promise<Resultado> {
  const datos = z.object({ diaId: id, fondo: centavos }).safeParse({ diaId, fondo: fondoCentavos });
  if (!datos.success) return { ok: false, mensaje: "Revisa el fondo de caja." };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.rpc("abrir_dia", { p_feria_dia_id: datos.data.diaId, p_fondo_centavos: datos.data.fondo });
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}

export interface ResultadoCierre {
  efectivoEsperado: number;
  diferencia: number;
  dolaresEsperados: number;
  diferenciaDolares: number;
}

export async function cerrarDia(
  diaId: string,
  efectivoContado: number,
  dolaresContados: number,
  notas: string,
): Promise<Resultado<ResultadoCierre>> {
  const datos = z
    .object({ diaId: id, efectivo: centavos, dolares: centavos, notas: z.string().trim().max(500, "Las notas admiten hasta 500 caracteres.") })
    .safeParse({ diaId, efectivo: efectivoContado, dolares: dolaresContados, notas });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.rpc("cerrar_dia", {
      p_feria_dia_id: datos.data.diaId,
      p_efectivo_contado_centavos: datos.data.efectivo,
      p_notas: datos.data.notas || null,
      p_dolares_contados_centavos: datos.data.dolares,
    });
    if (error) return fallo(error);
    refresh();
    const r = data as Record<string, number>;
    return listo({
      efectivoEsperado: Number(r.efectivo_esperado_centavos),
      diferencia: Number(r.diferencia_centavos),
      dolaresEsperados: Number(r.dolares_esperados_centavos),
      diferenciaDolares: Number(r.diferencia_dolares_centavos),
    });
  });
}

export async function reabrirDia(diaId: string, motivoTexto: string): Promise<Resultado> {
  const datos = z.object({ diaId: id, motivo }).safeParse({ diaId, motivo: motivoTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.rpc("reabrir_dia", { p_feria_dia_id: datos.data.diaId, p_motivo: datos.data.motivo });
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}

export async function anularVenta(ventaId: string, motivoTexto: string): Promise<Resultado> {
  const datos = z.object({ ventaId: id, motivo }).safeParse({ ventaId, motivo: motivoTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.rpc("anular_venta", { p_venta_id: datos.data.ventaId, p_motivo: datos.data.motivo });
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}
