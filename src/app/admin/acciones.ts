"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { olvidarRecuperacion, vieneDeRecuperacion } from "@/lib/admin/recuperacion";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/reglas";
import { esAdminActiva } from "@/lib/admin/sesion";
import { crearClienteAdmin, crearClienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { ok: true } | { ok: false; mensaje: string };

const correo = z.email().max(254);

const entradaLogin = z.object({ correo, contrasena: z.string().min(1).max(200) });

export async function entrarComoAdmin(correoIngresado: string, contrasena: string): Promise<Resultado> {
  const datos = entradaLogin.safeParse({ correo: correoIngresado.trim().toLowerCase(), contrasena });
  if (!datos.success) return { ok: false, mensaje: "Revisa el correo: parece que le falta algo." };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: datos.data.correo,
    password: datos.data.contrasena,
  });
  if (error) {
    if (error.code === "invalid_credentials") return { ok: false, mensaje: "El correo o la contraseña no coinciden." };
    if (error.status === 429) return { ok: false, mensaje: "Demasiados intentos seguidos. Espera unos minutos." };
    console.error("entrarComoAdmin", error);
    return { ok: false, mensaje: "No pudimos iniciar sesión. Revisa la conexión e intenta otra vez." };
  }

  // Por aquí solo entra administración: un vendedor entra con su nombre y PIN.
  const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", data.user.id).maybeSingle();
  if (!esAdminActiva(perfil)) {
    await supabase.auth.signOut();
    return { ok: false, mensaje: "Esta cuenta no tiene acceso de administración." };
  }
  return { ok: true };
}

/**
 * Manda el enlace para crear contraseña nueva. Responde lo mismo exista o no
 * la cuenta, para que nadie pueda averiguar qué correos son de administración.
 */
export async function pedirEnlace(correoIngresado: string): Promise<Resultado> {
  const datos = correo.safeParse(correoIngresado.trim().toLowerCase());
  if (!datos.success) return { ok: false, mensaje: "Escribe un correo válido, por ejemplo nombre@correo.com." };

  // Mismo tiempo de respuesta con o sin cuenta: si no, la demora delataría qué correos son de admin.
  // (No se manda en segundo plano porque el enlace por defecto guarda una cookie en esta respuesta.)
  const listo = Date.now() + TIEMPO_FIJO_MS;
  const resultado = await enviarEnlace(datos.data);
  const falta = listo - Date.now();
  if (falta > 0) await new Promise((r) => setTimeout(r, falta));
  return resultado;
}

const TIEMPO_FIJO_MS = 2500;

async function enviarEnlace(destino: string): Promise<Resultado> {
  try {
    // Solo a cuentas de administración activas: los vendedores tienen correos internos
    // que no reciben mensajes, y un envío rebotado daña la reputación del remitente.
    if (!(await esCorreoDeAdmin(destino))) return { ok: true };

    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.resetPasswordForEmail(destino, {
      redirectTo: `${await baseDelSitio()}/auth/confirmar`,
    });
    // Un límite de envíos (429) se calla: el correo anterior ya está en camino.
    if (error && error.status !== 429) {
      console.error("pedirEnlace", error);
      return { ok: false, mensaje: "No pudimos enviar el correo. Intenta otra vez en un momento." };
    }
    return { ok: true };
  } catch (e) {
    console.error("pedirEnlace", e);
    return { ok: false, mensaje: "No pudimos enviar el correo. Intenta otra vez en un momento." };
  }
}

async function esCorreoDeAdmin(buscado: string) {
  const admin = crearClienteAdmin();
  const { data: perfiles, error } = await admin.from("perfiles").select("id").eq("rol", "admin").eq("activo", true);
  if (error) throw error;
  const usuarios = await Promise.all(perfiles.map(({ id }) => admin.auth.admin.getUserById(id)));
  return usuarios.some(({ data }) => data.user?.email?.toLowerCase() === buscado);
}

// A dónde apunta el enlace del correo. En producción sale de la configuración y
// nunca de las cabeceras de la petición: Origin y Host los pone quien llama, y
// entonces solo la lista de URLs permitidas de Supabase evitaría que el enlace
// (con su código de acceso) terminara en otro sitio. Vercel define
// VERCEL_PROJECT_PRODUCTION_URL solo; NEXT_PUBLIC_SITE_URL sirve para un dominio propio.
async function baseDelSitio() {
  const fija = process.env.NEXT_PUBLIC_SITE_URL;
  if (fija) return fija.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Falta NEXT_PUBLIC_SITE_URL: sin ella no se puede armar el enlace del correo.");
  }
  // En desarrollo se abre por localhost o por la IP de la PC: vale la de la petición.
  const h = await headers();
  return h.get("origin") ?? `http://${h.get("host")}`;
}

const entradaNueva = z
  .object({
    contrasena: z.string().min(LARGO_MINIMO_CONTRASENA).max(200),
    repetida: z.string(),
  })
  .refine((d) => d.contrasena === d.repetida);

export async function guardarContrasena(contrasena: string, repetida: string): Promise<Resultado> {
  const datos = entradaNueva.safeParse({ contrasena, repetida });
  if (!datos.success) {
    return {
      ok: false,
      mensaje:
        contrasena.length < LARGO_MINIMO_CONTRASENA
          ? `Usa al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`
          : "Las dos contraseñas no coinciden.",
    };
  }

  const supabase = await crearClienteServidor();
  const { data: sesion } = await supabase.auth.getClaims();
  const id = sesion?.claims.sub;
  if (!id) return { ok: false, mensaje: "El enlace venció. Pide uno nuevo desde «¿La olvidaste?»." };

  const { data: perfil } = await supabase.from("perfiles").select("rol, activo").eq("id", id).maybeSingle();
  if (!esAdminActiva(perfil)) return { ok: false, mensaje: "Esta cuenta no tiene acceso de administración." };
  if (!(await vieneDeRecuperacion(id))) {
    return { ok: false, mensaje: "Para cambiar la contraseña, pide un enlace nuevo desde «¿La olvidaste?»." };
  }

  const { error } = await supabase.auth.updateUser({ password: datos.data.contrasena });
  if (error) {
    if (error.code === "same_password") return { ok: false, mensaje: "Es igual a la que tenías. Elige una distinta." };
    if (error.code === "weak_password") {
      return { ok: false, mensaje: "Es muy fácil de adivinar. Mezcla palabras, números o símbolos." };
    }
    console.error("guardarContrasena", error);
    return { ok: false, mensaje: "No pudimos guardarla. Revisa la conexión e intenta otra vez." };
  }
  await olvidarRecuperacion();
  return { ok: true };
}

export async function salirDeAdmin() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/admin/login");
}
