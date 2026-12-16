import { formatoCordobas } from "@/lib/dinero";
import type { AvisoPromocion, Promocion } from "./calculo";

/** "2x1", "−10%", "C$250" */
export function etiquetaPromo(p: Promocion): string {
  if (p.tipo === "nxm") return `${p.lleva}x${p.paga}`;
  if (p.tipo === "porcentaje") return `−${Number(p.porcentaje)}%`;
  return formatoCordobas(p.precioEspecialCentavos ?? 0, { corto: true });
}

/** "Agrega 1 más y sale gratis" / "Faltan 2 para el 3x2" */
export function textoAviso(a: AvisoPromocion): string {
  if (a.faltan === 1) return "Agrega 1 más y sale gratis";
  return `Faltan ${a.faltan} para el ${etiquetaPromo(a.promocion)}`;
}

/** Normaliza para buscar sin importar tildes ni mayúsculas. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

export function fechaLarga(fechaISO: string): string {
  // fecha es un date (YYYY-MM-DD); se fija el mediodía para no cruzar de día.
  return new Date(`${fechaISO}T12:00:00`).toLocaleDateString("es-NI", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
