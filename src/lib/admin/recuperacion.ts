import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// La contraseña de admin solo se cambia con la sesión que abrió el enlace del
// correo. Una sesión normal no basta: si la admin deja la tablet con el panel
// abierto, otra persona podría ponerle una contraseña suya y seguir entrando
// después de que ella cierre sesión.
//
// /auth/confirmar deja esta cookie firmada al validar el enlace. Va firmada
// porque una cookie sin firma se puede crear a mano desde el navegador.

const COOKIE = "agm_recuperacion";
const VIGENCIA_SEGUNDOS = 30 * 60;

function secreto(): string {
  const valor = process.env.PIN_SECRET;
  if (!valor || valor.length < 32) throw new Error("PIN_SECRET falta o es muy corto (.env.local)");
  return valor;
}

// El prefijo separa esta firma de la del PIN, que usa el mismo secreto.
const firma = (usuarioId: string, vence: number, clave: string) =>
  createHmac("sha256", clave).update(`recuperacion:${usuarioId}:${vence}`).digest("hex");

export function crearMarca(usuarioId: string, clave: string, ahora = Date.now()): string {
  const vence = Math.floor(ahora / 1000) + VIGENCIA_SEGUNDOS;
  return `${vence}.${firma(usuarioId, vence, clave)}`;
}

export function marcaValida(valor: string | undefined, usuarioId: string, clave: string, ahora = Date.now()): boolean {
  const [venceTexto, recibida] = valor?.split(".") ?? [];
  const vence = Number(venceTexto);
  if (!recibida || !Number.isInteger(vence) || vence * 1000 < ahora) return false;
  const esperada = Buffer.from(firma(usuarioId, vence, clave), "hex");
  const dada = Buffer.from(recibida, "hex");
  return dada.length === esperada.length && timingSafeEqual(dada, esperada);
}

export async function marcarRecuperacion(usuarioId: string): Promise<void> {
  (await cookies()).set(COOKIE, crearMarca(usuarioId, secreto()), {
    httpOnly: true,
    sameSite: "lax",
    // En desarrollo la tablet entra por http://192.168.x.x: una cookie secure no se guardaría.
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VIGENCIA_SEGUNDOS,
  });
}

export async function vieneDeRecuperacion(usuarioId: string): Promise<boolean> {
  return marcaValida((await cookies()).get(COOKIE)?.value, usuarioId, secreto());
}

export async function olvidarRecuperacion(): Promise<void> {
  (await cookies()).delete(COOKIE);
}
