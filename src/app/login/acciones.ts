"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contrasenaDeVendedor } from "@/lib/pin";
import { PIN_VALIDO } from "@/lib/reglas";
import { crearClienteAdmin, crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoLogin =
  | { ok: true }
  | { ok: false; mensaje: string; restantes?: number; bloqueadoHasta?: string | null };

const entradaPin = z.object({ perfilId: z.uuid(), pin: z.string().regex(PIN_VALIDO) });

const ERROR_GENERICO: ResultadoLogin = {
  ok: false,
  mensaje: "No pudimos verificar el PIN. Revisa la conexión e intenta otra vez.",
};

export async function entrarConPin(perfilId: string, pin: string): Promise<ResultadoLogin> {
  try {
    return await verificarPin(perfilId, pin);
  } catch (e) {
    console.error("entrarConPin", e);
    return ERROR_GENERICO;
  }
}

async function verificarPin(perfilId: string, pin: string): Promise<ResultadoLogin> {
  const datos = entradaPin.safeParse({ perfilId, pin });
  if (!datos.success) return { ok: false, mensaje: "El PIN tiene 6 dígitos." };

  // Llave secreta: quien llega aquí todavía no tiene sesión, y el RLS no le deja ver nada.
  const admin = crearClienteAdmin();
  const [{ data: perfil }, { data: usuario, error: errUsuario }] = await Promise.all([
    admin.from("perfiles").select("id, rol, activo").eq("id", datos.data.perfilId).maybeSingle(),
    admin.auth.admin.getUserById(datos.data.perfilId),
  ]);
  // Por aquí solo entran vendedores: una admin entra con correo y contraseña.
  if (!perfil || perfil.rol !== "vendedor" || !perfil.activo) {
    return { ok: false, mensaje: "Ese usuario no está activo. Pide ayuda a la administradora." };
  }
  if (errUsuario || !usuario.user.email) return ERROR_GENERICO;

  // El intento se anota ANTES de probar el PIN. Si se anotara después, veinte
  // peticiones simultáneas pasarían todas antes de que contara el primer fallo.
  const { data: intento, error: errIntento } = await admin.rpc("pin_reservar_intento", { p_perfil_id: perfil.id });
  if (errIntento || !intento) {
    console.error("pin_reservar_intento", errIntento);
    return ERROR_GENERICO;
  }
  const { permitido, restantes, bloqueado_hasta: bloqueadoHasta } = intento as {
    permitido: boolean;
    restantes: number;
    bloqueado_hasta: string | null;
  };
  if (!permitido) return { ok: false, mensaje: "Demasiados intentos.", restantes: 0, bloqueadoHasta };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: usuario.user.email,
    password: contrasenaDeVendedor(perfil.id, datos.data.pin),
  });

  if (!error) {
    await admin.rpc("pin_registrar_intento", { p_perfil_id: perfil.id, p_exito: true });
    return { ok: true };
  }
  // El intento se devuelve solo si el PIN no llegó a probarse: sin red (status 0),
  // límite de Supabase (429) o falla de su lado (5xx). Cualquier otra respuesta
  // ya dice algo sobre el PIN; devolverla permitiría probar PINs sin límite.
  const noSeProbo = !error.status || error.status === 429 || error.status >= 500;
  if (noSeProbo) {
    await admin.rpc("pin_devolver_intento", { p_perfil_id: perfil.id });
    return ERROR_GENERICO;
  }
  if (error.code !== "invalid_credentials") {
    console.error("entrarConPin", error.code, error.status);
    return ERROR_GENERICO;
  }

  return {
    ok: false,
    mensaje: bloqueadoHasta ? "Demasiados intentos." : "PIN incorrecto.",
    restantes,
    bloqueadoHasta,
  };
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
