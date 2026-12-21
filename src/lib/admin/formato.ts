// Fechas y horas del panel. Las fechas de feria son `date` (YYYY-MM-DD) y se
// fijan al mediodía para no cruzar de día; las horas son timestamptz y se
// muestran en la hora de Nicaragua.

const ZONA = "America/Managua";

const diaCorto = new Intl.DateTimeFormat("es-NI", { weekday: "short", day: "numeric", month: "short" });
const diaLargo = new Intl.DateTimeFormat("es-NI", { weekday: "long", day: "numeric", month: "long" });
const diaMes = new Intl.DateTimeFormat("es-NI", { day: "numeric", month: "short" });
const diaMesAno = new Intl.DateTimeFormat("es-NI", { day: "numeric", month: "short", year: "numeric" });
const hora = new Intl.DateTimeFormat("es-NI", { hour: "numeric", minute: "2-digit", timeZone: ZONA });
const fechaHoraFmt = new Intl.DateTimeFormat("es-NI", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: ZONA,
});
const hoyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" });
const semanaCorta = new Intl.DateTimeFormat("es-NI", { weekday: "short" });
const mesCorto = new Intl.DateTimeFormat("es-NI", { month: "short" });

const mediodia = (fecha: string) => new Date(`${fecha}T12:00:00`);
const sinPunto = (t: string) => t.replace(/\./g, "");

/** "lun 15 dic" */
export function fechaCorta(fecha: string): string {
  return sinPunto(diaCorto.format(mediodia(fecha)));
}

/** "lunes, 15 de diciembre" con mayúscula inicial */
export function fechaLargaAdmin(fecha: string): string {
  const t = diaLargo.format(mediodia(fecha));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** "15–16 dic 2026", "30 dic 2026 – 2 ene 2027" o "15 dic 2026" */
export function rangoFechas(inicio: string, fin: string): string {
  const a = mediodia(inicio);
  const b = mediodia(fin);
  if (inicio === fin) return sinPunto(diaMesAno.format(a));
  if (a.getFullYear() !== b.getFullYear()) return `${sinPunto(diaMesAno.format(a))} – ${sinPunto(diaMesAno.format(b))}`;
  if (a.getMonth() === b.getMonth()) return `${a.getDate()}–${sinPunto(diaMesAno.format(b))}`;
  return `${sinPunto(diaMes.format(a))} – ${sinPunto(diaMesAno.format(b))}`;
}

/** Número del día y mes corto por separado, para las fichas de día. */
export function partesFecha(fecha: string): { semana: string; dia: number; mes: string } {
  const d = mediodia(fecha);
  return {
    semana: sinPunto(semanaCorta.format(d)),
    dia: d.getDate(),
    mes: sinPunto(mesCorto.format(d)),
  };
}

/** "3:42 p. m." en hora de Nicaragua */
export function horaManagua(instante: string): string {
  return hora.format(new Date(instante));
}

/** "15 dic, 3:42 p. m." en hora de Nicaragua */
export function fechaHora(instante: string): string {
  return sinPunto(fechaHoraFmt.format(new Date(instante))).replace(/p m/, "p. m.").replace(/a m/, "a. m.");
}

/** Fecha de hoy en Nicaragua, YYYY-MM-DD. */
export function hoyEnManagua(ahora = new Date()): string {
  return hoyFmt.format(ahora);
}

/** "1 venta" / "3 ventas" */
export function plural(n: number, uno: string, varios: string): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? uno : varios}`;
}
