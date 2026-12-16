import "server-only";
import { createHmac } from "node:crypto";

/**
 * Contraseña real de un vendedor en Supabase Auth = HMAC(PIN_SECRET, id + PIN).
 * El PIN no se guarda en ningún lado, y sin PIN_SECRET adivinar PINs contra
 * Supabase directamente no sirve. Ver docs/database.md §4.1.
 */
export function contrasenaDeVendedor(perfilId: string, pin: string): string {
  const secreto = process.env.PIN_SECRET;
  if (!secreto || secreto.length < 32) throw new Error("PIN_SECRET falta o es muy corto (.env.local)");
  return createHmac("sha256", secreto).update(`${perfilId}:${pin}`).digest("hex");
}

export const PIN_VALIDO = /^\d{6}$/;
