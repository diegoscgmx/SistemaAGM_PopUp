import "server-only";
import { io } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import type { ProductoCatalogo, Promocion } from "./calculo";

export interface Sesion {
  id: string;
  nombre: string;
  rol: "admin" | "vendedor";
}

export interface DiaAbierto {
  id: string;
  fecha: string;
  feriaId: string;
  feriaNombre: string;
  feriaLugar: string | null;
}

/** Valor de la tasa si la tabla de ajustes está vacía. */
export const TASA_DOLAR_INICIAL = 36.62;

export interface DatosCaja {
  sesion: Sesion;
  /** Córdobas por dólar, solo para la calculadora (las ventas son en córdobas). */
  tasaDolar: number;
  dia: DiaAbierto | null;
  catalogo: ProductoCatalogo[];
  promociones: Promocion[];
}

/**
 * Una consulta que falla no es lo mismo que una consulta sin filas: se lanza
 * para que app/error.tsx ofrezca reintentar, en vez de mostrar datos falsos.
 */
function exigir<T>({ data, error }: { data: T; error: { message: string } | null }, que: string): T {
  if (error) throw new Error(`cargarDatosCaja (${que}): ${error.message}`);
  return data;
}

/**
 * Todo lo que la pantalla de venta necesita, leído con la sesión del usuario (RLS).
 * "sin-acceso": hay sesión, pero el usuario ya no está activo.
 */
export async function cargarDatosCaja(): Promise<DatosCaja | "sin-sesion" | "sin-acceso"> {
  // La sesión de Supabase compara vencimientos con la hora actual: todo esto es por visita.
  await io();
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return "sin-sesion";

  const perfil = exigir(
    await supabase.from("perfiles").select("id, nombre, rol, activo").eq("id", userId).maybeSingle(),
    "perfil",
  );
  if (!perfil || !perfil.activo) return "sin-acceso";
  const sesion: Sesion = { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol };

  const ajustes = exigir(await supabase.from("ajustes").select("tasa_dolar").maybeSingle(), "tasa");
  const tasaDolar = ajustes?.tasa_dolar ? Number(ajustes.tasa_dolar) : TASA_DOLAR_INICIAL;

  const diaFila = exigir(
    await supabase
      .from("feria_dias")
      .select("id, fecha, feria_id, ferias(nombre, lugar)")
      .eq("estado", "abierto")
      .maybeSingle(),
    "día abierto",
  );
  if (!diaFila) return { sesion, tasaDolar, dia: null, catalogo: [], promociones: [] };

  const feria = diaFila.ferias as unknown as { nombre: string; lugar: string | null };
  const dia: DiaAbierto = {
    id: diaFila.id,
    fecha: diaFila.fecha,
    feriaId: diaFila.feria_id,
    feriaNombre: feria.nombre,
    feriaLugar: feria.lugar,
  };

  const [respuestaProductos, respuestaPromos] = await Promise.all([
    supabase
      .from("feria_productos")
      .select("id, precio_centavos, productos(codigo, nombre)")
      .eq("feria_id", dia.feriaId)
      .eq("activo", true),
    supabase
      .from("promociones")
      .select(
        "id, nombre, tipo, alcance, lleva, paga, porcentaje, precio_especial_centavos, promocion_productos(feria_producto_id), promocion_dias(feria_dia_id)",
      )
      .eq("feria_id", dia.feriaId)
      .eq("activa", true),
  ]);
  const productos = exigir(respuestaProductos, "catálogo");
  const promos = exigir(respuestaPromos, "promociones");

  const catalogo: ProductoCatalogo[] = (productos ?? [])
    .map((p) => {
      const prod = p.productos as unknown as { codigo: string; nombre: string };
      return { id: p.id, codigo: prod.codigo, nombre: prod.nombre, precioCentavos: Number(p.precio_centavos) };
    })
    .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));

  const promociones: Promocion[] = (promos ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    tipo: p.tipo,
    alcance: p.alcance,
    lleva: p.lleva,
    paga: p.paga,
    porcentaje: p.porcentaje == null ? null : Number(p.porcentaje),
    precioEspecialCentavos: p.precio_especial_centavos == null ? null : Number(p.precio_especial_centavos),
    productos: (p.promocion_productos as { feria_producto_id: string }[]).map((x) => x.feria_producto_id),
    dias: (p.promocion_dias as { feria_dia_id: string }[]).map((x) => x.feria_dia_id),
  }));

  return { sesion, tasaDolar, dia, catalogo, promociones };
}
