"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contrasenaDeVendedor } from "@/lib/pin";
import { crearClienteAdmin, crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoLogin =
  | { ok: true }
  | { ok: false; mensaje: string; restantes?: number; bloqueadoHasta?: string | null };

const entradaPin = z.object({
  perfilId: z.uuid(),
  pin: z.string().regex(/^\d{6}$/),
});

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

  const admin = crearClienteAdmin();

  const { data: perfil } = await admin
    .from("perfiles")
    .select("id, rol, activo")
    .eq("id", datos.data.perfilId)
    .maybeSingle();
  if (!perfil || perfil.rol !== "vendedor" || !perfil.activo) {
    return { ok: false, mensaje: "Ese usuario no está activo. Pide ayuda a la administradora." };
  }

  const { data: usuario, error: errUsuario } = await admin.auth.admin.getUserById(perfil.id);
  if (errUsuario || !usuario.user.email) return ERROR_GENERICO;

  // El intento se cuenta ANTES de probar el PIN: si no, muchas peticiones a la
  // vez pasarían todas el límite antes de que se anotara el primer fallo.
  const { data: intento, error: errIntento } = await admin.rpc("pin_reservar_intento", {
    p_perfil_id: perfil.id,
  });
  if (errIntento || !intento) {
    console.error("pin_reservar_intento", errIntento);
    return ERROR_GENERICO;
  }
  const { permitido, restantes, bloqueado_hasta: bloqueadoHasta } = intento as {
    permitido: boolean;
    restantes: number;
    bloqueado_hasta: string | null;
  };
  if (!permitido) {
    return { ok: false, mensaje: "Demasiados intentos.", restantes: 0, bloqueadoHasta };
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: usuario.user.email,
    password: contrasenaDeVendedor(perfil.id, datos.data.pin),
  });

  if (!error) {
    await admin.rpc("pin_registrar_intento", { p_perfil_id: perfil.id, p_exito: true });
    return { ok: true };
  }
  // Un error que no es "credenciales inválidas" (red, límite de Supabase) no cuenta como intento.
  if (error.code !== "invalid_credentials") {
    await admin.rpc("pin_devolver_intento", { p_perfil_id: perfil.id });
    return ERROR_GENERICO;
  }

  return {
    ok: false,
    mensaje: bloqueadoHasta ? "Demasiados intentos." : "PIN incorrecto.",
    restantes,
    bloqueadoHasta,
  };
}

const entradaAdmin = z.object({
  correo: z.email(),
  contrasena: z.string().min(1),
});

export async function entrarComoAdmin(correo: string, contrasena: string): Promise<ResultadoLogin> {
  const datos = entradaAdmin.safeParse({ correo: correo.trim(), contrasena });
  if (!datos.success) return { ok: false, mensaje: "Escribe tu correo y contraseña." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: datos.data.correo,
    password: datos.data.contrasena,
  });
  if (error) {
    return {
      ok: false,
      mensaje:
        error.code === "invalid_credentials"
          ? "Correo o contraseña incorrectos."
          : "No pudimos iniciar sesión. Intenta en un momento.",
    };
  }

  // Solo admins entran por aquí (los vendedores usan su PIN).
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil || perfil.rol !== "admin" || !perfil.activo) {
    await supabase.auth.signOut();
    return { ok: false, mensaje: "Esta cuenta no es de administración." };
  }
  return { ok: true };
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}
