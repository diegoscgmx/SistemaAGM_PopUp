"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, listo, primerError, uuid as id, type Resultado } from "@/lib/admin/accion";

const promocion = z
  .object({
    nombre: z.string().trim().min(2, "Ponle un nombre de al menos 2 caracteres.").max(80, "El nombre admite hasta 80 caracteres."),
    tipo: z.enum(["nxm", "porcentaje", "precio_especial"]),
    alcance: z.enum(["productos", "todo_catalogo"]),
    lleva: z.number().int().nullable(),
    paga: z.number().int().nullable(),
    porcentaje: z.number().nullable(),
    precioEspecial: z.number().int().nullable(),
    activa: z.boolean(),
    productos: z.array(id).max(2000),
    dias: z.array(id).max(31),
  })
  .superRefine((p, ctx) => {
    const problema = (message: string) => ctx.addIssue({ code: "custom", message });
    if (p.tipo === "nxm") {
      if (!p.lleva || p.lleva < 2 || p.lleva > 20) problema("«Lleva» debe ser un número de 2 a 20.");
      else if (!p.paga || p.paga < 1 || p.paga >= p.lleva) problema("«Paga» debe ser menor que «lleva» (por ejemplo, lleva 2 y paga 1).");
    }
    if (p.tipo === "porcentaje" && !(p.porcentaje && p.porcentaje > 0 && p.porcentaje < 100)) {
      problema("El descuento debe ser mayor que 0% y menor que 100%.");
    }
    if (p.tipo === "porcentaje" && p.porcentaje && Math.abs(Math.round(p.porcentaje * 100) - p.porcentaje * 100) > 1e-6) {
      problema("El porcentaje admite hasta dos decimales.");
    }
    if (p.tipo === "precio_especial") {
      if (!p.precioEspecial || p.precioEspecial <= 0) problema("Indica el precio especial.");
      if (p.alcance !== "productos") problema("El precio especial solo vale para productos elegidos.");
    }
    if (p.alcance === "productos" && p.productos.length === 0) problema("Elige al menos un producto para la promoción.");
  });

export type PromocionEntrada = z.input<typeof promocion>;

export async function guardarPromocion(feriaId: string, promocionId: string | null, entrada: PromocionEntrada): Promise<Resultado<string>> {
  const datos = promocion.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error, "Revisa la promoción.") };
  if (!id.safeParse(feriaId).success || (promocionId !== null && !id.safeParse(promocionId).success)) {
    return { ok: false, mensaje: "La promoción no es válida." };
  }
  const p = datos.data;
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.rpc("guardar_promocion", {
      p_feria_id: feriaId,
      p_promocion_id: promocionId,
      p_nombre: p.nombre,
      p_tipo: p.tipo,
      p_alcance: p.alcance,
      p_lleva: p.tipo === "nxm" ? p.lleva : null,
      p_paga: p.tipo === "nxm" ? p.paga : null,
      p_porcentaje: p.tipo === "porcentaje" ? p.porcentaje : null,
      p_precio_especial_centavos: p.tipo === "precio_especial" ? p.precioEspecial : null,
      p_activa: p.activa,
      p_productos: p.alcance === "productos" ? p.productos : [],
      p_dias: p.dias,
    });
    if (error) {
      // Solo pasa en una base a la que le faltan migraciones. Mejor decirlo claro que dar un error genérico.
      if (error.code === "PGRST202") return { ok: false, mensaje: "Falta aplicar la migración del panel en Supabase (guardar_promocion)." };
      return fallo(error);
    }
    refresh();
    return listo(data as string);
  });
}

export async function cambiarActivaPromocion(promocionId: string, activa: boolean): Promise<Resultado> {
  if (!id.safeParse(promocionId).success) return { ok: false, mensaje: "La promoción no es válida." };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.from("promociones").update({ activa }).eq("id", promocionId);
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}

export async function borrarPromocion(promocionId: string): Promise<Resultado> {
  if (!id.safeParse(promocionId).success) return { ok: false, mensaje: "La promoción no es válida." };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.from("promociones").delete().eq("id", promocionId);
    if (error) {
      if (error.code === "23503") return { ok: false, mensaje: "Ya se usó en ventas: desactívala en lugar de borrarla." };
      return fallo(error);
    }
    refresh();
    return hecho;
  });
}

export async function copiarPromociones(feriaId: string, origenId: string): Promise<Resultado<number>> {
  if (!id.safeParse(feriaId).success || !id.safeParse(origenId).success) return { ok: false, mensaje: "Elige la feria de origen." };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.rpc("copiar_promociones", { p_feria_origen: origenId, p_feria_destino: feriaId });
    if (error) return fallo(error);
    refresh();
    return listo(Number(data));
  });
}
