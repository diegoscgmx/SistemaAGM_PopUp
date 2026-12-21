import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export interface SesionAdmin {
  id: string;
  nombre: string;
  correo: string | null;
}

type Perfil = { rol: string; activo: boolean } | null;

/** La misma regla que es_admin() en la base: rol admin y cuenta activa. */
export const esAdminActiva = (perfil: Perfil): boolean => perfil?.rol === "admin" && perfil.activo === true;

/**
 * "sin-sesion": nadie entró. "no-admin": hay sesión, pero es de un vendedor o
 * de una cuenta desactivada. Con cache() se consulta una vez por petición
 * aunque la pidan el layout, el encabezado de la feria y la página.
 */
export const obtenerAdmin = cache(async (): Promise<SesionAdmin | "sin-sesion" | "no-admin"> => {
  // Leer la sesión compara vencimientos con la hora actual: con Cache Components
  // eso tiene que marcarse como dato de la visita, no del prerender.
  await io();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return "sin-sesion";

  const { data: perfil, error } = await supabase.from("perfiles").select("id, nombre, rol, activo").eq("id", claims.sub).maybeSingle();
  if (error) throw new Error(`obtenerAdmin: ${error.message}`);
  if (!perfil || !esAdminActiva(perfil)) return "no-admin";

  return { id: perfil.id, nombre: perfil.nombre, correo: typeof claims.email === "string" ? claims.email : null };
});
