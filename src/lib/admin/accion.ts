import "server-only";
import { z } from "zod";
import type { Cliente } from "@/lib/supabase/consulta";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { mensajeDeError, type ErrorBase } from "./errores";

export type Resultado<T = undefined> = { ok: true; datos: T } | { ok: false; mensaje: string };

/**
 * Una server action se puede llamar con un POST hecho a mano, sin pasar por la
 * pantalla. Por eso cada acción del panel entra por aquí: sin una admin activa
 * no se toca nada. El RLS y las funciones de la base lo vuelven a revisar.
 */
export async function comoAdmin<T>(hacer: (supabase: Cliente, adminId: string) => Promise<Resultado<T>>): Promise<Resultado<T>> {
  try {
    const supabase = await crearClienteServidor();
    const { data: claims } = await supabase.auth.getClaims();
    const id = claims?.claims.sub;
    if (!id) return { ok: false, mensaje: "Tu sesión venció. Vuelve a entrar." };
    const { data: esAdmin, error } = await supabase.rpc("es_admin");
    if (error) return fallo(error);
    if (esAdmin !== true) return { ok: false, mensaje: "Esta cuenta no tiene acceso de administración." };
    return await hacer(supabase, id);
  } catch (e) {
    console.error("acción del panel", e);
    return { ok: false, mensaje: "Algo falló. Revisa la conexión e intenta otra vez." };
  }
}

// Errores que la admin provoca al usar el panel (reglas de la base, datos
// repetidos o en uso). No son fallas: no hace falta llenar el log con ellos.
const ESPERADOS = new Set(["P0001", "23505", "23514", "23503"]);

export function fallo(error: ErrorBase | null | undefined, porDefecto?: string): { ok: false; mensaje: string } {
  if (error && !ESPERADOS.has(error.code ?? "")) console.error("acción del panel", error);
  return { ok: false, mensaje: mensajeDeError(error, porDefecto) };
}

export const listo = <T>(datos: T): Resultado<T> => ({ ok: true, datos });
export const hecho: Resultado = { ok: true, datos: undefined };

export const uuid = z.uuid();

/** El primer problema que encontró zod, ya redactado para la admin. */
export const primerError = (e: z.ZodError, porDefecto = "Revisa los datos.") => e.issues[0]?.message ?? porDefecto;
