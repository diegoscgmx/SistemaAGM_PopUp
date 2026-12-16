import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Destino del enlace "crear contraseña nueva" del correo. Acepta las dos formas
 * que Supabase puede mandar:
 * - `?code=`: la plantilla por defecto. Solo funciona en el mismo navegador
 *   donde se pidió el enlace (guarda una clave en una cookie).
 * - `?token_hash=&type=recovery`: con la plantilla recomendada en
 *   supabase/README.md. Funciona aunque se abra en otro aparato.
 * El destino es fijo: nunca se redirige a una URL que venga en el enlace.
 */
export async function GET(request: NextRequest) {
  const parametros = request.nextUrl.searchParams;
  const code = parametros.get("code");
  const tokenHash = parametros.get("token_hash");
  const tipo = parametros.get("type");

  const supabase = await crearClienteServidor();
  let valido = false;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    valido = !error;
    if (error) console.error("confirmar (code)", error.code ?? error.message);
  } else if (tokenHash && tipo === "recovery") {
    const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    valido = !error;
    if (error) console.error("confirmar (token_hash)", error.code ?? error.message);
  }

  const destino = valido ? "/admin/nueva-contrasena" : "/admin/login?enlace=vencido";
  return NextResponse.redirect(new URL(destino, request.nextUrl.origin));
}
