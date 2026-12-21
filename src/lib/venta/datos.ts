import "server-only";
import { io } from "next/cache";
import { TASA_DOLAR_INICIAL } from "@/lib/dinero";
import { exigir, todasLasFilas } from "@/lib/supabase/consulta";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { compararCodigos } from "@/lib/texto";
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

export interface DatosCaja {
  sesion: Sesion;
  /** Córdobas por dólar. La venta siempre se registra en córdobas. */
  tasaDolar: number;
  dia: DiaAbierto | null;
  catalogo: ProductoCatalogo[];
  promociones: Promocion[];
}

/**
 * Lo que necesita la pantalla de venta, leído con la sesión del usuario: el
 * RLS solo deja ver la feria con caja abierta y su catálogo activo.
 * "sin-acceso" = hay sesión pero el perfil está desactivado.
 */
export async function cargarDatosCaja(): Promise<DatosCaja | "sin-sesion" | "sin-acceso"> {
  // La sesión compara vencimientos con la hora actual: esto es por visita, no del prerender.
  await io();
  const supabase = await crearClienteServidor();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return "sin-sesion";

  const [perfilR, ajustesR, diaR] = await Promise.all([
    supabase.from("perfiles").select("id, nombre, rol, activo").eq("id", userId).maybeSingle(),
    supabase.from("ajustes").select("tasa_dolar").maybeSingle(),
    supabase.from("feria_dias").select("id, fecha, feria_id, ferias(nombre, lugar)").eq("estado", "abierto").maybeSingle(),
  ]);
  const perfil = exigir(perfilR, "perfil");
  if (!perfil || !perfil.activo) return "sin-acceso";
  const sesion: Sesion = { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol };

  const ajustes = exigir(ajustesR, "tasa");
  const tasaDolar = ajustes?.tasa_dolar ? Number(ajustes.tasa_dolar) : TASA_DOLAR_INICIAL;

  const diaFila = exigir(diaR, "día abierto");
  if (!diaFila) return { sesion, tasaDolar, dia: null, catalogo: [], promociones: [] };

  const feria = diaFila.ferias as unknown as { nombre: string; lugar: string | null };
  const dia: DiaAbierto = {
    id: diaFila.id,
    fecha: diaFila.fecha,
    feriaId: diaFila.feria_id,
    feriaNombre: feria.nombre,
    feriaLugar: feria.lugar,
  };

  const [productos, promosR] = await Promise.all([
    todasLasFilas(
      (desde, hasta) =>
        supabase
          .from("feria_productos")
          .select("id, precio_centavos, productos(codigo, nombre)")
          .eq("feria_id", dia.feriaId)
          .eq("activo", true)
          .order("id")
          .range(desde, hasta),
      "catálogo",
    ),
    supabase
      .from("promociones")
      .select(
        "id, nombre, tipo, alcance, lleva, paga, porcentaje, precio_especial_centavos, promocion_productos(feria_producto_id), promocion_dias(feria_dia_id)",
      )
      .eq("feria_id", dia.feriaId)
      .eq("activa", true),
  ]);
  const promos = exigir(promosR, "promociones");

  const catalogo: ProductoCatalogo[] = productos
    .map((p) => {
      const prod = p.productos as unknown as { codigo: string; nombre: string };
      return { id: p.id, codigo: prod.codigo, nombre: prod.nombre, precioCentavos: Number(p.precio_centavos) };
    })
    .sort((a, b) => compararCodigos(a.codigo, b.codigo));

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
