import { describe, expect, it } from "vitest";
import { crearMarca, marcaValida } from "./recuperacion";

const CLAVE = "x".repeat(40);
const ADMIN = "00000000-0000-0000-0000-00000000000a";
const AHORA = Date.UTC(2026, 11, 20, 18, 0, 0);

describe("marca de recuperación de contraseña", () => {
  it("vale para la misma admin dentro de los 30 minutos", () => {
    const marca = crearMarca(ADMIN, CLAVE, AHORA);
    expect(marcaValida(marca, ADMIN, CLAVE, AHORA + 29 * 60_000)).toBe(true);
  });

  it("vence a los 30 minutos", () => {
    const marca = crearMarca(ADMIN, CLAVE, AHORA);
    expect(marcaValida(marca, ADMIN, CLAVE, AHORA + 31 * 60_000)).toBe(false);
  });

  it("no sirve para otra cuenta ni con otro secreto", () => {
    const marca = crearMarca(ADMIN, CLAVE, AHORA);
    expect(marcaValida(marca, "00000000-0000-0000-0000-00000000000b", CLAVE, AHORA)).toBe(false);
    expect(marcaValida(marca, ADMIN, "y".repeat(40), AHORA)).toBe(false);
  });

  it("no acepta una marca hecha a mano o alterada", () => {
    const [vence, firma] = crearMarca(ADMIN, CLAVE, AHORA).split(".");
    expect(marcaValida(undefined, ADMIN, CLAVE, AHORA)).toBe(false);
    expect(marcaValida("9999999999.abc", ADMIN, CLAVE, AHORA)).toBe(false);
    expect(marcaValida(`${Number(vence) + 3600}.${firma}`, ADMIN, CLAVE, AHORA)).toBe(false);
    expect(marcaValida(vence, ADMIN, CLAVE, AHORA)).toBe(false);
  });
});
