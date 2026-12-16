// Todo el dinero viaja en centavos enteros (C$950.50 = 95050).
// Solo se convierte a texto al mostrar, y solo se convierte desde texto al teclear.

const entero = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * 171090 -> "C$1,710.90"; 90000 -> "C$900.00".
 * Con { corto: true } omite ".00" (etiquetas sueltas: precio en el catálogo, billetes).
 * En columnas de montos usa siempre el formato completo para que alineen.
 */
export function formatoCordobas(centavos: number, { corto = false }: { corto?: boolean } = {}): string {
  const signo = centavos < 0 ? "−" : "";
  const abs = Math.abs(centavos);
  const texto = corto && abs % 100 === 0 ? entero.format(abs / 100) : decimal.format(abs / 100);
  return `${signo}C$${texto}`;
}

/** Solo el número, sin "C$": 171090 -> "1,710.90" */
export function formatoMonto(centavos: number): string {
  return formatoCordobas(centavos).replace("C$", "");
}

/**
 * Convierte lo que se teclea ("1,500", "950.5", "950.50") a centavos.
 * Devuelve null si no es un monto válido. No usa aritmética de punto flotante.
 */
export function aCentavos(texto: string): number | null {
  const limpio = texto.replace(/[,\sC$]/g, "");
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(limpio)) return null;
  const [ent, dec = ""] = limpio.split(".");
  return Number(ent) * 100 + Number(dec.padEnd(2, "0"));
}

/** Centavos -> texto editable ("1500", "950.5"): sin separador de miles. */
export function aTextoEditable(centavos: number): string {
  if (centavos % 100 === 0) return String(centavos / 100);
  return (centavos / 100).toFixed(2).replace(/0$/, "");
}

// ---------------------------------------------------------------------------
// Dólares. La tasa se lleva en diezmilésimas (numeric(10,4) en la base) y la
// conversión redondea igual que round() de Postgres, para que la tablet y el
// servidor den el mismo equivalente al centavo.
// ---------------------------------------------------------------------------
const diezmil = (tasa: number) => Math.round(tasa * 10000);

/** US$ en centavos -> C$ en centavos. 2000 (US$20) a 36.62 -> 73240 (C$732.40) */
export function dolaresACordobas(centavosUsd: number, tasa: number): number {
  return Math.floor((centavosUsd * diezmil(tasa) + 5000) / 10000);
}

/** C$ en centavos -> US$ en centavos (solo para mostrar, redondeado al centavo). */
export function cordobasADolares(centavos: number, tasa: number): number {
  return Math.round((centavos * 10000) / diezmil(tasa));
}

const usd = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdEntero = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 4671 -> "US$46.71"; con { corto: true } 2000 -> "US$20" */
export function formatoDolares(centavos: number, { corto = false }: { corto?: boolean } = {}): string {
  const texto = corto && centavos % 100 === 0 ? usdEntero.format(centavos / 100) : usd.format(centavos / 100);
  return "US$" + texto;
}
