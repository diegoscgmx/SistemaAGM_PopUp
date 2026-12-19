"use server";
import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { comoAdmin, fallo, hecho, type Resultado } from "@/lib/admin/accion";
import { contrasenaDeVendedor, PIN_VALIDO } from "@/lib/pin";
import { crearClienteAdmin } from "@/lib/supabase/servidor";

// Crear usuarios y cambiar contraseñas necesita la API de Auth con la llave
// secreta (solo en el servidor). Igual que scripts/usuarios.mjs.

const id = z.uuid();
const nombre = z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(80, "El nombre admite hasta 80 caracteres.");
const pin = z.string().regex(PIN_VALIDO, "El PIN tiene exactamente 6 dígitos.");
const primerError = (e: z.ZodError) => e.issues[0]?.message ?? "Revisa los datos.";

type ClienteSecreto = ReturnType<typeof crearClienteAdmin>;

/** Solo se tocan vendedores: un id equivocado nunca debe cambiar la contraseña de una admin. */
async function esVendedor(admin: ClienteSecreto, perfilId: string) {
  const { data } = await admin.from("perfiles").select("rol").eq("id", perfilId).maybeSingle();
  return data?.rol === "vendedor";
}

async function ponerPin(admin: ClienteSecreto, perfilId: string, nuevo: string) {
  const { error } = await admin.auth.admin.updateUserById(perfilId, { password: contrasenaDeVendedor(perfilId, nuevo) });
  if (error) return error;
  // PIN nuevo = contador de intentos fallidos en cero (si estaba bloqueado, se desbloquea).
  await admin.rpc("pin_registrar_intento", { p_perfil_id: perfilId, p_exito: true });
  return null;
}

export async function crearVendedor(nombreTexto: string, pinTexto: string): Promise<Resultado> {
  const datos = z.object({ nombre, pin }).safeParse({ nombre: nombreTexto, pin: pinTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async () => {
    const admin = crearClienteAdmin();
    // Correo interno: nunca recibe mensajes, solo identifica al usuario en Auth.
    const correo = `vendedor-${randomBytes(4).toString("hex")}@vendedores.aguamarinanic.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email: correo,
      password: randomBytes(24).toString("hex"),
      email_confirm: true,
    });
    if (error) {
      console.error("crearVendedor", error);
      return { ok: false, mensaje: "No se pudo crear el usuario. Intenta otra vez." };
    }
    const nuevoId = data.user.id;
    const deshacer = () => admin.auth.admin.deleteUser(nuevoId);

    const errPin = await ponerPin(admin, nuevoId, datos.data.pin);
    if (errPin) {
      await deshacer();
      console.error("crearVendedor (PIN)", errPin);
      return { ok: false, mensaje: "No se pudo guardar el PIN. Intenta otra vez." };
    }
    const { error: errPerfil } = await admin.from("perfiles").insert({ id: nuevoId, nombre: datos.data.nombre, rol: "vendedor" });
    if (errPerfil) {
      await deshacer();
      return fallo(errPerfil);
    }
    refresh();
    return hecho;
  });
}

export async function cambiarPin(perfilId: string, pinTexto: string): Promise<Resultado> {
  const datos = z.object({ id, pin }).safeParse({ id: perfilId, pin: pinTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async () => {
    const admin = crearClienteAdmin();
    if (!(await esVendedor(admin, datos.data.id))) return { ok: false, mensaje: "Solo se cambia el PIN de vendedores." };
    const error = await ponerPin(admin, datos.data.id, datos.data.pin);
    if (error) {
      console.error("cambiarPin", error);
      return { ok: false, mensaje: "No se pudo cambiar el PIN. Intenta otra vez." };
    }
    return hecho;
  });
}

export async function cambiarNombre(perfilId: string, nombreTexto: string): Promise<Resultado> {
  const datos = z.object({ id, nombre }).safeParse({ id: perfilId, nombre: nombreTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const { error } = await supabase.from("perfiles").update({ nombre: datos.data.nombre }).eq("id", datos.data.id);
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}

/** Desactivar corta el acceso al instante: la base lo revisa en cada consulta. */
export async function desactivarVendedor(perfilId: string): Promise<Resultado> {
  if (!id.safeParse(perfilId).success) return { ok: false, mensaje: "El vendedor no es válido." };
  return comoAdmin(async (supabase) => {
    const { data, error } = await supabase
      .from("perfiles")
      .update({ activo: false })
      .eq("id", perfilId)
      .eq("rol", "vendedor")
      .select("id");
    if (error) return fallo(error);
    if (!data?.length) return { ok: false, mensaje: "Solo se desactivan vendedores desde aquí." };
    refresh();
    return hecho;
  });
}

/** Al reactivar se pone un PIN nuevo: así una sesión vieja en otro aparato no sirve con el PIN de antes. */
export async function reactivarVendedor(perfilId: string, pinTexto: string): Promise<Resultado> {
  const datos = z.object({ id, pin }).safeParse({ id: perfilId, pin: pinTexto });
  if (!datos.success) return { ok: false, mensaje: primerError(datos.error) };
  return comoAdmin(async (supabase) => {
    const admin = crearClienteAdmin();
    if (!(await esVendedor(admin, datos.data.id))) return { ok: false, mensaje: "Solo se reactivan vendedores desde aquí." };
    const errPin = await ponerPin(admin, datos.data.id, datos.data.pin);
    if (errPin) {
      console.error("reactivarVendedor", errPin);
      return { ok: false, mensaje: "No se pudo guardar el PIN nuevo. Intenta otra vez." };
    }
    const { error } = await supabase.from("perfiles").update({ activo: true }).eq("id", datos.data.id);
    if (error) return fallo(error);
    refresh();
    return hecho;
  });
}
