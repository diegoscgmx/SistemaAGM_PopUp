"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, listo, type Resultado } from "@/lib/admin/accion";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige las fechas de la feria.");

const datosFeria = z
  .object({
    nombre: z.string().trim().min(3, "El nombre debe tener al menos 3 caracteres.").max(120, "El nombre admite hasta 120 caracteres."),
    lugar: z.string().trim().max(200, "El lugar admite hasta 200 caracteres."),
    fechaInicio: fecha,
    fechaFin: fecha,
    notas: z.string().trim().max(1000, "Las notas admiten hasta 1000 caracteres."),
  })
  .refine((d) => d.fechaFin >= d.fechaInicio, { message: "La fecha final no puede ser antes de la inicial." })
  .refine((d) => (Date.parse(d.fechaFin) - Date.parse(d.fechaInicio)) / 86_400_000 <= 30, {
    message: "Una feria dura como máximo 31 días.",
  });

export type DatosFeria = z.input<typeof datosFeria>;

function fila(d: z.output<typeof datosFeria>) {
  return {
    nombre: d.nombre,
    lugar: d.lugar || null,
    fecha_inicio: d.fechaInicio,
    fecha_fin: d.fechaFin,
    notas: d.notas || null,
  };
}

export interface ResultadoCrear {
  id: string;
  /** Avisos de lo que no se pudo copiar (la feria sí quedó creada). */
  avisos: string[];
}

export async function crearFeria(
  entrada: DatosFeria,
  copiarCatalogoDe: string | null,
  copiarPromosDe: string | null,
): Promise<Resultado<ResultadoCrear>> {
  const datos = datosFeria.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: datos.error.issues[0]?.message ?? "Revisa los datos." };
  const origenes = z.uuid().nullable();
  if (!origenes.safeParse(copiarCatalogoDe).success || !origenes.safeParse(copiarPromosDe).success) {
    return { ok: false, mensaje: "La feria de origen no es válida." };
  }

  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.from("ferias").insert(fila(datos.data)).select("id").single();
    if (error) return fallo(error);
    const id = data.id as string;
    const avisos: string[] = [];

    // Las promos se emparejan por producto: primero el catálogo.
    if (copiarCatalogoDe) {
      const { error: e } = await supabase.rpc("duplicar_catalogo", { p_feria_origen: copiarCatalogoDe, p_feria_destino: id });
      if (e) avisos.push("No se pudo copiar el catálogo. Cópialo desde la pestaña Catálogo.");
    }
    if (copiarPromosDe) {
      const { error: e } = await supabase.rpc("copiar_promociones", { p_feria_origen: copiarPromosDe, p_feria_destino: id });
      if (e) avisos.push("No se pudieron copiar las promociones. Revisa la pestaña Promociones.");
    }
    return listo({ id, avisos });
  });
}

export async function editarFeria(feriaId: string, entrada: DatosFeria): Promise<Resultado> {
  const datos = datosFeria.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: datos.error.issues[0]?.message ?? "Revisa los datos." };
  if (!z.uuid().safeParse(feriaId).success) return { ok: false, mensaje: "La feria no es válida." };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.from("ferias").update(fila(datos.data)).eq("id", feriaId).select("id");
    if (error) return fallo(error);
    if (!data?.length) return { ok: false, mensaje: "La feria ya no existe." };
    refresh();
    return hecho;
  });
}

export async function borrarFeria(feriaId: string): Promise<Resultado> {
  if (!z.uuid().safeParse(feriaId).success) return { ok: false, mensaje: "La feria no es válida." };
  return comoAdmin(async (supabase) => {
    // Una feria que ya tuvo caja es historia de caja aunque no tenga ventas.
    const { count, error: e } = await supabase
      .from("feria_dias")
      .select("id", { count: "exact", head: true })
      .eq("feria_id", feriaId)
      .neq("estado", "pendiente");
    if (e) return fallo(e);
    if (count) return { ok: false, mensaje: "Esta feria ya tuvo la caja abierta: no se puede borrar." };

    const { error } = await supabase.from("ferias").delete().eq("id", feriaId);
    if (error) {
      if (error.code === "23503") return { ok: false, mensaje: "Esta feria ya tiene ventas: no se puede borrar." };
      return fallo(error);
    }
    return hecho;
  });
}
