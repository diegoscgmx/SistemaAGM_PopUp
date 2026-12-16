import "server-only";
import { io } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface SesionAdmin {
  id: string;
  nombre: string;
  correo: string | null;
}

/**
 * La admin con sesión, leída con RLS. "sin-sesion": nadie entró.
 * "no-admin": hay sesión, pero es de un vendedor o de una cuenta desactivada.
 */
export async function obtenerAdmin(): Promise<SesionAdmin | "sin-sesion" | "no-admin"> {
  // La sesión compara vencimientos con la hora actual: se lee en cada visita.
  await io();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return "sin-sesion";

  const { data: perfil, error } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, activo")
    .eq("id", claims.sub)
    .maybeSingle();
  if (error) throw new Error(`obtenerAdmin: ${error.message}`);
  if (!perfil || perfil.rol !== "admin" || !perfil.activo) return "no-admin";

  return { id: perfil.id, nombre: perfil.nombre, correo: typeof claims.email === "string" ? claims.email : null };
}
