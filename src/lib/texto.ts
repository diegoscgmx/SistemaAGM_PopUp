// Sirve en el navegador y en el servidor.

/** Para buscar sin que importen tildes ni mayúsculas: "Pulsera Ámbar" → "pulsera ambar". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

// Un solo Collator: con localeCompare(…, opciones) V8 crea uno nuevo en cada
// comparación, y ordenar mil códigos pasaba de 2 ms a más de 100.
const coleccion = new Intl.Collator("es", { numeric: true });

/** Orden de códigos como lo lee una persona: P2 antes que P10. */
export const compararCodigos = (a: string, b: string) => coleccion.compare(a, b);
