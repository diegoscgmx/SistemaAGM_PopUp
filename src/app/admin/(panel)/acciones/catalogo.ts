"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, listo, type Resultado } from "@/lib/admin/accion";

const id = z.uuid();
const codigo = z
  .string()
  .transform((c) => c.trim().toUpperCase())
  .pipe(z.string().regex(/^\S{1,40}$/, "El código va sin espacios y con hasta 40 caracteres."));
const nombre = z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(160, "El nombre admite hasta 160 caracteres.");
// 0 = regalía: se registra como venta con su código y nombre, sin cobrar.
const precio = z.number().int().nonnegative("El precio no puede ser negativo.").max(99_999_999_99);

const producto = z.object({ codigo, nombre, precio });
export type ProductoEntrada = z.input<typeof producto>;

const primerError = (e: z.ZodError) => e.issues[0]?.message ?? "Revisa los datos.";

export async function agregarProducto(feriaId: string, entrada: ProductoEntrada): Promise<Resultado> {
  const datos = producto.safeParse(entrada);
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  if (!id.safeParse(feriaId).success) return { ok: false, mensaje: "La feria no es válida." };
  return comoAdmin(async (supabase) => {
    const { codigo, nombre, precio } = datos.data;
    // El código es la identidad del producto en todas las ferias: si ya existe, se reutiliza y se le pone este nombre.
    const { data: prod, error } = await supabase
      .from("productos")
      .upsert({ codigo, nombre }, { onConflict: "codigo" })
      .select("id")
      .single();
    if (error) return fallo(error);
    const { error: e2 } = await supabase
      .from("feria_productos")
      .insert({ feria_id: feriaId, producto_id: prod.id, precio_centavos: precio });
    if (e2) return fallo(e2);
    refresh();
    return hecho;
  });
}

export async function editarProducto(feriaProductoId: string, entrada: { nombre: string; precio: number }): Promise<Resultado> {
  const datos = z.object({ id, nombre, precio }).safeParse({ id: feriaProductoId, ...entrada });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const { data: fp, error } = await supabase
      .from("feria_productos")
      .update({ precio_centavos: datos.data.precio })
      .eq("id", datos.data.id)
      .select("producto_id")
      .single();
    if (error) return fallo(error);
    const { error: e2 } = await supabase.from("productos").update({ nombre: datos.data.nombre }).eq("id", fp.producto_id);
    if (e2) return fallo(e2);
    refresh();
    return hecho;
  });
}

export async function cambiarActivoProducto(feriaProductoId: string, activo: boolean): Promise<Resultado> {
  if (!id.safeParse(feriaProductoId).success) return { ok: false, mensaje: "El producto no es válido." };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.from("feria_productos").update({ activo }).eq("id", feriaProductoId);
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}

export async function quitarProducto(feriaProductoId: string): Promise<Resultado> {
  if (!id.safeParse(feriaProductoId).success) return { ok: false, mensaje: "El producto no es válido." };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.from("feria_productos").delete().eq("id", feriaProductoId);
    if (error) {
      if (error.code === "23503") return { ok: false, mensaje: "Ya se vendió en esta feria: desactívalo en lugar de quitarlo." };
      return fallo(error);
    }
    refresh();
    return hecho;
  });
}

export interface ResultadoImportar {
  agregados: number;
  actualizados: number;
}

/** Filas pegadas desde Excel (código, nombre, precio). Agrega las nuevas y actualiza nombre y precio de las que ya estaban. */
export async function importarCatalogo(feriaId: string, filas: ProductoEntrada[]): Promise<Resultado<ResultadoImportar>> {
  if (!id.safeParse(feriaId).success) return { ok: false, mensaje: "La feria no es válida." };
  const datos = z.array(producto).min(1, "No hay filas para importar.").max(2000, "Importa hasta 2,000 productos a la vez.").safeParse(filas);
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  const codigos = datos.data.map((f) => f.codigo);
  if (new Set(codigos).size !== codigos.length) return { ok: false, mensaje: "Hay códigos repetidos en lo que pegaste." };

  return comoAdmin(async (supabase) => {
    const { data: prods, error } = await supabase
      .from("productos")
      .upsert(datos.data.map(({ codigo, nombre }) => ({ codigo, nombre })), { onConflict: "codigo" })
      .select("id, codigo");
    if (error) return fallo(error);
    const idPorCodigo = new Map(prods.map((p) => [p.codigo as string, p.id as string]));

    const { data: previos, error: e1 } = await supabase.from("feria_productos").select("producto_id").eq("feria_id", feriaId);
    if (e1) return fallo(e1);
    const yaEstaban = new Set(previos.map((p) => p.producto_id as string));

    const { error: e2 } = await supabase.from("feria_productos").upsert(
      datos.data.map((f) => ({ feria_id: feriaId, producto_id: idPorCodigo.get(f.codigo), precio_centavos: f.precio, activo: true })),
      { onConflict: "feria_id,producto_id" },
    );
    if (e2) return fallo(e2);
    refresh();
    const actualizados = datos.data.filter((f) => yaEstaban.has(idPorCodigo.get(f.codigo) ?? "")).length;
    return listo({ agregados: datos.data.length - actualizados, actualizados });
  });
}

export async function copiarCatalogo(feriaId: string, origenId: string): Promise<Resultado<number>> {
  if (!id.safeParse(feriaId).success || !id.safeParse(origenId).success) return { ok: false, mensaje: "Elige la feria de origen." };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase.rpc("duplicar_catalogo", { p_feria_origen: origenId, p_feria_destino: feriaId });
    if (error) return fallo(error);
    refresh();
    return listo(Number(data));
  });
}
