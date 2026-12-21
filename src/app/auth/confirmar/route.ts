import { NextResponse, type NextRequest } from "next/server";
import { marcarRecuperacion } from "@/lib/admin/recuperacion";
import { crearClienteServidor } from "@/lib/supabase/servidor";

// Destino del enlace "crear contraseña nueva" del correo. Supabase manda una de dos formas:
//   ?code=                    plantilla por defecto. Solo sirve en el navegador donde se
//                             pidió el enlace, porque la clave quedó en una cookie de ese navegador.
//   ?token_hash=&type=recovery  plantilla de supabase/README.md. Sirve en cualquier aparato.
// El destino es fijo: nunca se redirige a una URL que venga en el enlace.
export async function GET(request: NextRequest) {
  const parametros = request.nextUrl.searchParams;
  const code = parametros.get("code");
  const tokenHash = parametros.get("token_hash");
  const tipo = parametros.get("type");

  const supabase = await crearClienteServidor();
  let usuarioId: string | null = null;
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.error("confirmar (code)", error.code ?? error.message);
    usuarioId = data.user?.id ?? null;
  } else if (tokenHash && tipo === "recovery") {
    const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    if (error) console.error("confirmar (token_hash)", error.code ?? error.message);
    usuarioId = data.user?.id ?? null;
  }

  if (usuarioId) await marcarRecuperacion(usuarioId);
  const destino = usuarioId ? "/admin/nueva-contrasena" : "/admin/login?enlace=vencido";
  return NextResponse.redirect(new URL(destino, request.nextUrl.origin));
}
