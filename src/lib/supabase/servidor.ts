import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/** Cliente con la sesión del usuario (cookies). Respeta RLS. */
export async function crearClienteServidor() {
  const almacen = await cookies();
  return createServerClient(SUPABASE_URL(), SUPABASE_PUBLISHABLE_KEY(), {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Llamado desde un Server Component: el proxy ya refresca la sesión.
        }
      },
    },
  });
}

/**
 * Cliente con la llave secreta: se salta RLS. Úsalo SOLO en el servidor y
 * solo para lo que un usuario sin sesión no puede hacer (listar vendedores en
 * el login, contar intentos de PIN, crear usuarios).
 */
export function crearClienteAdmin() {
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!secreta) {
    throw new Error("Falta SUPABASE_SECRET_KEY en .env.local (Supabase → Project Settings → API Keys).");
  }
  return createClient(SUPABASE_URL(), secreta, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
