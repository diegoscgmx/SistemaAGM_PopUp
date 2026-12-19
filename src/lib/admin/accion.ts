import "server-only";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { mensajeDeError, type ErrorBase } from "./errores";

export type Resultado<T = undefined> = { ok: true; datos: T } | { ok: false; mensaje: string };

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

/**
 * Cada acción del panel se puede llamar con un POST directo, no solo desde la
 * pantalla: se comprueba que quien llama sea una admin activa antes de tocar
 * nada. (El RLS y las funciones de la base lo vuelven a comprobar.)
 */
export async function comoAdmin<T>(
  hacer: (supabase: Cliente, adminId: string) => Promise<Resultado<T>>,
): Promise<Resultado<T>> {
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

export function fallo(error: ErrorBase | null | undefined, porDefecto?: string): { ok: false; mensaje: string } {
  if (error && !["P0001", "23505", "23514", "23503"].includes(error.code ?? "")) console.error("acción del panel", error);
  return { ok: false, mensaje: mensajeDeError(error, porDefecto) };
}

export const listo = <T>(datos: T): Resultado<T> => ({ ok: true, datos });
export const hecho: Resultado = { ok: true, datos: undefined };
