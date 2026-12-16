import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refresca la sesión de Supabase en cada request y manda a /login a quien no
// tenga sesión. Es solo un filtro rápido: la autorización real la hacen la
// página (que vuelve a validar al usuario) y el RLS de la base de datos.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Impiden que un caché intermedio guarde una respuesta que trae la sesión.
  let sinCache: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (lista, cabeceras) => {
          for (const { name, value } of lista) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of lista) response.cookies.set(name, value, options);
          sinCache = { ...sinCache, ...cabeceras };
          for (const [nombre, valor] of Object.entries(sinCache)) response.headers.set(nombre, valor);
        },
      },
    },
  );

  // Una redirección es otra respuesta: hay que pasarle las cookies recién renovadas.
  const redirigir = (ruta: string) => {
    const redireccion = NextResponse.redirect(new URL(ruta, request.url));
    for (const cookie of response.cookies.getAll()) redireccion.cookies.set(cookie);
    for (const [nombre, valor] of Object.entries(sinCache)) redireccion.headers.set(nombre, valor);
    return redireccion;
  };

  const { data } = await supabase.auth.getClaims();
  const conSesion = Boolean(data?.claims);
  const enLogin = request.nextUrl.pathname.startsWith("/login");
  // /demo solo existe en desarrollo (la página devuelve 404 en producción).
  if (request.nextUrl.pathname.startsWith("/demo")) return response;

  if (!conSesion && !enLogin) return redirigir("/login");
  if (conSesion && enLogin) return redirigir("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|marca/|.*\\.(?:png|svg|jpg|webp|ico|woff2)$).*)"],
};
