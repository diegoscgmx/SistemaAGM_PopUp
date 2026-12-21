// Sin "use client" a propósito: así las mismas clases sirven en Server y Client
// Components. Las reglas de color y tamaño están en DESIGN.md.

export const campoBase =
  "h-14 w-full rounded-xl border border-linea bg-white px-4 text-[1.0625rem] text-texto outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-suave/70 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 aria-[invalid=true]:border-error/60 aria-[invalid=true]:focus:ring-error-fondo";

export const campo = `${campoBase} disabled:bg-linea disabled:text-suave`;

export const campoFila =
  "h-12 w-full rounded-xl border border-linea bg-white px-3 text-[0.9375rem] text-texto outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-suave/70 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 aria-[invalid=true]:border-error/60";

export const areaTexto =
  "min-h-24 w-full resize-y rounded-xl border border-linea bg-white px-4 py-3 text-[1rem] leading-snug text-texto outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-suave/70 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 aria-[invalid=true]:border-error/60";

const base = "presionable inline-flex items-center justify-center gap-2 font-semibold disabled:cursor-not-allowed";

export const botonPrimario = `${base} h-14 rounded-xl bg-marca px-5 text-[1.0625rem] text-tinta hover:bg-marca-hondo disabled:bg-linea disabled:text-suave`;

export const botonCaja = `${base} h-16 w-full rounded-2xl bg-marca px-5 text-[1.1875rem] text-tinta shadow-[0_6px_16px_-8px_rgb(26_116_119/0.6)] hover:bg-marca-hondo disabled:bg-linea disabled:text-suave disabled:shadow-none`;

/** El segundo toque de una acción que no se deshace (cerrar caja, registrar). */
export const botonConfirmar = `${base} h-16 w-full rounded-2xl bg-tinta px-5 text-[1.1875rem] text-white hover:bg-marca-900 disabled:bg-linea disabled:text-suave`;

export const botonBorde = `${base} h-12 rounded-xl border border-linea bg-white px-4 text-[0.9375rem] text-marca-700 hover:border-marca hover:bg-marca-50 disabled:text-suave disabled:hover:border-linea disabled:hover:bg-white`;

export const botonTexto = `${base} h-12 rounded-xl px-3 text-[0.9375rem] text-marca-700 hover:bg-marca-50 disabled:text-suave disabled:hover:bg-transparent`;

export const botonPeligro = `${base} h-14 rounded-xl bg-error px-5 text-[1.0625rem] text-white hover:bg-error/90 disabled:bg-linea disabled:text-suave`;

export const botonPeligroTexto = `${base} h-12 rounded-xl px-3 text-[0.9375rem] text-error hover:bg-error-fondo disabled:text-suave`;

export const tituloPagina = "text-[1.75rem] leading-tight font-semibold text-texto text-balance";
export const tituloSeccion = "text-[1.1875rem] leading-tight font-semibold text-texto";
