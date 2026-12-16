"use client";
import { ArrowLeft, Banknote, CreditCard, Landmark, LoaderCircle, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { aCentavos, aTextoEditable, dolaresParaCubrir, formatoCordobas, formatoDolares, formatoMonto } from "@/lib/dinero";
import { evaluarPagos, MONTO_RECIBIDO_FALTA, repartirPagos, type MetodoPago, type PagoBorrador } from "@/lib/venta/calculo";

const METODOS: { metodo: MetodoPago; nombre: string; Icono: typeof Banknote }[] = [
  { metodo: "efectivo", nombre: "Efectivo", Icono: Banknote },
  { metodo: "tarjeta", nombre: "Tarjeta", Icono: CreditCard },
  { metodo: "transferencia", nombre: "Transferencia", Icono: Landmark },
];

interface Props {
  totalCentavos: number;
  /** córdobas por dólar */
  tasaDolar: number;
  pagos: PagoBorrador[];
  enviando: boolean;
  error: string | null;
  onAgregar: (metodo: MetodoPago, montoCentavos: number) => void;
  onCambiar: (id: string, cambios: Partial<PagoBorrador>) => void;
  onQuitar: (id: string) => void;
  onVolver: () => void;
  onRegistrar: () => void;
}

/** Montos de billete rápidos: exacto y los redondeos hacia arriba más comunes. */
function sugerenciasEfectivo(monto: number): number[] {
  const opciones = [monto, ...[10000, 50000, 100000].map((paso) => Math.ceil(monto / paso) * paso)];
  return [...new Set(opciones)].filter((v) => v >= monto).slice(0, 4);
}

/**
 * Pago completo y los billetes de dólar comunes que alcanzan para cubrir lo
 * que falta (si falta US$18, no se ofrece el de 10). Si lo que falta pasa de
 * US$100, se ofrece el siguiente múltiplo de 100 y el de 200.
 */
const BILLETES_DOLAR = [1000, 2000, 5000, 10000];
function sugerenciasDolares(centavosUsd: number): number[] {
  const alcanzan = BILLETES_DOLAR.filter((b) => b > centavosUsd);
  const redondos = (centavosUsd < 10000 ? [] : [10000, 20000]).map((paso) => Math.ceil(centavosUsd / paso) * paso).filter((v) => v > centavosUsd);
  return [centavosUsd, ...new Set([...alcanzan, ...redondos])].slice(0, 4);
}

/** Un error se muestra en la tarjeta solo cuando el dato ya se empezó a escribir. */
function errorVisible(p: PagoBorrador, error?: string): string | undefined {
  if (!error || error === MONTO_RECIBIDO_FALTA) return undefined;
  if (p.metodo === "tarjeta" && !p.ultimos4) return undefined;
  if (p.metodo === "transferencia" && !p.referencia) return undefined;
  if (p.metodo === "dolares" && p.dolaresPorDefecto) return undefined;
  return error;
}

export function Cobro(props: Props) {
  const { totalCentavos, tasaDolar, pagos, enviando, error, onAgregar, onCambiar, onQuitar, onVolver, onRegistrar } = props;
  const reparto = repartirPagos(totalCentavos, pagos, tasaDolar);
  const estado = evaluarPagos(totalCentavos, reparto.pagos);
  // Dólares vive dentro de Efectivo: la base guarda un pago "efectivo" (C$) y/o uno "dolares" (US$).
  const hay = (m: MetodoPago) => pagos.some((p) => p.metodo === m);
  const yaUsado = (m: MetodoPago) => m === "efectivo" && hay("efectivo") && hay("dolares");
  const pendiente = Math.max(estado.restanteCentavos, 0);
  const ultimo = reparto.pagos.at(-1);
  const [otroMetodo, setOtroMetodo] = useState(false);
  // "Ingrese el monto recibido" no se repite sobre el botón: el campo vacío ya va marcado.
  const avisoPie = [...estado.errores.values()].find((e) => e !== MONTO_RECIBIDO_FALTA);
  const mostrarMetodos = pendiente > 0 || (otroMetodo && pendiente === 0 && pagos.length === 1);

  /** Al sumar un método, el que era último deja de tomar "lo que falta": se le fija su monto actual. */
  function agregar(metodo: MetodoPago) {
    if (ultimo && ultimo.metodo !== "efectivo" && ultimo.metodo !== "dolares") onCambiar(ultimo.id, { montoCentavos: ultimo.montoCentavos });
    // Un segundo efectivo es en la otra moneda.
    onAgregar(metodo === "efectivo" && hay("efectivo") ? "dolares" : metodo, pendiente);
    setOtroMetodo(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 px-3 pt-3 md:px-4">
        <button
          type="button"
          onClick={onVolver}
          disabled={enviando}
          className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-suave hover:text-texto disabled:opacity-50"
        >
          <ArrowLeft className="size-[18px]" aria-hidden />
          Volver al ticket
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pb-4 md:px-5">
        <p className="mt-1 flex items-baseline justify-between border-b border-linea pb-3">
          <span className="text-[1rem] font-semibold text-texto">Total a cobrar</span>
          <span className="numeros text-[1.5rem] leading-none font-semibold text-texto">{formatoCordobas(totalCentavos)}</span>
        </p>

        {pagos.length === 0 ? (
          <div className="mt-6">
            <p className="text-[1.0625rem] font-semibold text-texto">¿Cómo paga?</p>
            <div className="mt-3 grid grid-cols-3 gap-3">
              {METODOS.map(({ metodo, nombre, Icono }) => (
                <button
                  key={metodo}
                  type="button"
                  onClick={() => onAgregar(metodo, totalCentavos)}
                  className="presionable flex h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border border-linea bg-white px-1 text-[0.9375rem] font-semibold text-texto hover:border-marca hover:bg-marca-50"
                >
                  <Icono className="size-6 text-marca-700" strokeWidth={1.75} aria-hidden />
                  {nombre}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {reparto.pagos.map((p, i) => (
              <TarjetaPago
                key={p.id}
                pago={p}
                indice={i}
                varios={pagos.length > 1}
                esUltimo={i === pagos.length - 1}
                aCubrirCentavos={reparto.aCubrirCentavos[i]}
                tasaDolar={tasaDolar}
                otraMonedaUsada={reparto.pagos.find((x) => x.id !== p.id && (x.metodo === "efectivo" || x.metodo === "dolares"))?.metodo ?? null}
                error={errorVisible(p, estado.errores.get(p.id))}
                faltaMonto={estado.errores.get(p.id) === MONTO_RECIBIDO_FALTA}
                puedeQuitar={!enviando}
                onCambiar={(c) => onCambiar(p.id, c)}
                onQuitar={() => onQuitar(p.id)}
              />
            ))}

            {mostrarMetodos ? (
              <div className="rounded-2xl border border-dashed border-marca-200 bg-marca-50/60 p-3">
                <p className="px-1 text-[0.9375rem] text-texto">
                  {pendiente > 0 ? (
                    <>
                      Falta <strong className="numeros font-semibold">{formatoCordobas(pendiente)}</strong>. Cobrar el resto con:
                    </>
                  ) : (
                    "Agregar otro método:"
                  )}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {METODOS.map(({ metodo, nombre, Icono }) => (
                    <button
                      key={metodo}
                      type="button"
                      disabled={yaUsado(metodo)}
                      onClick={() => agregar(metodo)}
                      className="presionable flex h-16 flex-col items-center justify-center gap-1 rounded-xl border border-linea bg-white text-[0.8125rem] font-semibold text-texto hover:border-marca disabled:opacity-40"
                    >
                      <Icono className="size-5 text-marca-700" strokeWidth={1.75} aria-hidden />
                      {nombre}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              ultimo &&
              ultimo.metodo !== "efectivo" &&
              ultimo.metodo !== "dolares" &&
              pagos.length === 1 &&
              estado.restanteCentavos === 0 && (
                <button
                  type="button"
                  onClick={() => setOtroMetodo(true)}
                  className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:bg-marca-50"
                >
                  <Plus className="size-[18px]" aria-hidden />
                  Pagar una parte con otro método
                </button>
              )
            )}
            {estado.restanteCentavos < 0 && (
              <p className="rounded-xl bg-error-fondo px-4 py-3 text-[0.9375rem] text-error">
                Los pagos suman <strong className="numeros">{formatoCordobas(-estado.restanteCentavos)}</strong> de más.
                Ajusta un monto.
              </p>
            )}
          </div>
        )}
      </div>

      <footer className="border-t border-linea bg-white px-4 pt-3 pb-4 md:px-5">
        {estado.cambioCentavos > 0 && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-marca px-4 py-3 text-tinta">
            <span className="text-[1rem] leading-tight font-semibold">Cambio a<br />entregar</span>
            <span className="numeros text-[3rem] leading-none font-semibold tracking-[-0.02em]">
              {formatoCordobas(estado.cambioCentavos)}
            </span>
          </div>
        )}
        {!estado.listo && pagos.length > 0 && estado.restanteCentavos === 0 && !error && avisoPie && (
          <p className="mb-3 text-center text-[0.9375rem] text-suave">{avisoPie}</p>
        )}
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-error-fondo px-4 py-3 text-[0.9375rem] leading-snug text-error">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={!estado.listo || enviando}
          onClick={onRegistrar}
          className="presionable inline-flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-marca text-[1.1875rem] font-semibold text-tinta shadow-[0_6px_16px_-8px_rgb(26_116_119/0.6)] hover:bg-marca-hondo disabled:bg-panel disabled:text-suave disabled:shadow-none"
        >
          {enviando && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
          {enviando ? "Registrando…" : "Registrar venta"}
        </button>
      </footer>
    </div>
  );
}

function TarjetaPago({
  pago,
  indice,
  varios,
  esUltimo,
  aCubrirCentavos,
  tasaDolar,
  otraMonedaUsada,
  error,
  faltaMonto,
  puedeQuitar,
  onCambiar,
  onQuitar,
}: {
  /** ya repartido: montoCentavos es lo que este pago cubre */
  pago: PagoBorrador;
  indice: number;
  varios: boolean;
  esUltimo: boolean;
  aCubrirCentavos: number;
  tasaDolar: number;
  /** moneda de efectivo que ya usa otro pago de la venta */
  otraMonedaUsada: MetodoPago | null;
  error?: string;
  /** efectivo sin monto recibido: se resalta el campo */
  faltaMonto: boolean;
  puedeQuitar: boolean;
  onCambiar: (c: Partial<PagoBorrador>) => void;
  onQuitar: () => void;
}) {
  const meta = METODOS.find((m) => m.metodo === (pago.metodo === "dolares" ? "efectivo" : pago.metodo))!;
  const esEfectivo = pago.metodo === "efectivo" || pago.metodo === "dolares";
  const recibido = pago.recibidoCentavos ?? null;
  // Los US$ que cubren lo que le toca a este pago: lo que significa "Pago completo".
  const dolaresCompletos = dolaresParaCubrir(aCubrirCentavos, tasaDolar);

  // Un pago recién agregado se trae a la vista: es el que se va a completar ahora.
  const ref = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (indice > 0) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [indice]);

  return (
    <fieldset ref={ref} className={`scroll-mb-3 rounded-2xl border bg-white p-3.5 ${error ? "border-error/40" : "border-linea"}`}>
      <legend className="sr-only">
        Pago {indice + 1}: {meta.nombre}
      </legend>
      <div className="flex items-center gap-2">
        {!(esEfectivo && varios) && <meta.Icono className="size-5 text-marca-700" strokeWidth={1.75} aria-hidden />}
        <span className="text-[1rem] font-semibold text-texto">{meta.nombre}</span>
        {esEfectivo && (
          <div role="group" aria-label="Moneda del efectivo" className="inline-flex rounded-xl bg-panel p-1">
            {(["efectivo", "dolares"] as const).map((m) => {
              const activo = pago.metodo === m;
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={activo}
                  disabled={!activo && otraMonedaUsada === m}
                  // Al cambiar de moneda se empieza de cero: un monto de la otra moneda no sirve.
                  onClick={() => onCambiar({ metodo: m, recibidoCentavos: null, dolaresCentavos: null, completo: false })}
                  className={`presionable h-10 min-w-12 rounded-lg px-3 text-[0.9375rem] font-semibold disabled:opacity-40 ${
                    activo ? "bg-white text-marca-800 shadow-sm" : "text-suave hover:text-texto"
                  }`}
                >
                  {m === "efectivo" ? "C$" : "US$"}
                </button>
              );
            })}
          </div>
        )}
        {varios && (
          <span className="numeros ml-auto text-[1rem] font-semibold text-texto">{formatoCordobas(pago.montoCentavos)}</span>
        )}
        <button
          type="button"
          onClick={onQuitar}
          disabled={!puedeQuitar}
          aria-label={`Quitar pago con ${meta.nombre.toLowerCase()}`}
          className={`presionable -mr-2 grid size-12 place-items-center rounded-xl text-suave hover:bg-error-fondo hover:text-error ${varios ? "" : "ml-auto"}`}
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {pago.metodo === "efectivo" ? (
        <div className="mt-3">
          <CampoMonto
            etiqueta="Ingrese el monto recibido en córdobas"
            centavos={recibido}
            placeholder={formatoMonto(aCubrirCentavos)}
            enfocar={indice > 0}
            resaltar={faltaMonto}
            onCambiar={(v) => onCambiar({ recibidoCentavos: v || null, completo: false })}
          />
          {esUltimo && aCubrirCentavos > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {sugerenciasEfectivo(aCubrirCentavos).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() =>
                    onCambiar(v === aCubrirCentavos ? { completo: true, recibidoCentavos: null } : { recibidoCentavos: v, completo: false })
                  }
                  className={`presionable numeros h-12 rounded-xl border px-3.5 text-[0.9375rem] font-semibold ${
                    recibido === v ? "border-marca-700 bg-marca-50 text-marca-800" : "border-linea text-texto hover:border-marca"
                  }`}
                >
                  {v === aCubrirCentavos ? "Pago completo" : formatoCordobas(v, { corto: true })}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : pago.metodo === "dolares" ? (
        <div className="mt-3">
          <CampoMonto
            etiqueta="Ingrese el monto recibido en dólares"
            prefijo="US$"
            centavos={pago.dolaresPorDefecto ? null : (pago.dolaresCentavos ?? null)}
            placeholder={formatoMonto(dolaresCompletos)}
            enfocar={indice > 0}
            resaltar={faltaMonto}
            onCambiar={(v) => onCambiar({ dolaresCentavos: v || null, completo: false })}
          />
          {!pago.dolaresPorDefecto && pago.equivalenteCentavos != null && (
            <p className="numeros mt-2 text-[0.875rem] text-suave">
              = {formatoCordobas(pago.equivalenteCentavos)} a {tasaDolar} por dólar.
              {pago.sinCambioPorRedondeo ? " Sin cambio: lo que sobra es redondeo." : " El cambio se da en córdobas."}
            </p>
          )}
          {esUltimo && aCubrirCentavos > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {sugerenciasDolares(dolaresCompletos).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() =>
                    onCambiar(v === dolaresCompletos ? { completo: true, dolaresCentavos: null } : { dolaresCentavos: v, completo: false })
                  }
                  className={`presionable numeros h-12 rounded-xl border px-3.5 text-[0.9375rem] font-semibold ${
                    !pago.dolaresPorDefecto && pago.dolaresCentavos === v ? "border-marca-700 bg-marca-50 text-marca-800" : "border-linea text-texto hover:border-marca"
                  }`}
                >
                  {v === dolaresCompletos ? "Pago completo" : formatoDolares(v, { corto: true })}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={`mt-3 grid gap-3 ${varios && !esUltimo ? "grid-cols-2" : ""}`}>
          {varios && !esUltimo && (
            <CampoMonto etiqueta="Monto" centavos={pago.montoCentavos} onCambiar={(v) => onCambiar({ montoCentavos: v })} />
          )}
          {pago.metodo === "tarjeta" ? (
            <label className="block">
              <span className="etiqueta text-suave">Últimos 4 de la tarjeta</span>
              <input
                value={pago.ultimos4 ?? ""}
                onChange={(e) => onCambiar({ ultimos4: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                inputMode="numeric"
                autoComplete="off"
                autoFocus={indice > 0}
                placeholder="0000"
                className="numeros mt-1.5 h-14 w-full rounded-xl border border-linea px-3 text-[1.25rem] tracking-[0.3em] outline-none focus:border-marca-700 focus:ring-4 focus:ring-marca-100"
              />
            </label>
          ) : (
            <label className="block">
              <span className="etiqueta text-suave">Referencia</span>
              <input
                value={pago.referencia ?? ""}
                onChange={(e) => onCambiar({ referencia: e.target.value.slice(0, 60) })}
                autoComplete="off"
                autoCapitalize="characters"
                autoFocus={indice > 0}
                placeholder="Nº de referencia"
                className="mt-1.5 h-14 w-full rounded-xl border border-linea px-3 text-[1.0625rem] outline-none focus:border-marca-700 focus:ring-4 focus:ring-marca-100"
              />
            </label>
          )}
          {varios && esUltimo && <p className="-mt-1 text-[0.8125rem] text-suave">Cubre lo que falta del total.</p>}
        </div>
      )}
      {error && <p className="mt-2 text-[0.875rem] font-medium text-error">{error}</p>}
    </fieldset>
  );
}

function CampoMonto({
  etiqueta,
  centavos,
  placeholder,
  enfocar,
  resaltar = false,
  prefijo = "C$",
  onCambiar,
}: {
  enfocar?: boolean;
  /** campo obligatorio todavía vacío */
  resaltar?: boolean;
  prefijo?: string;
  etiqueta: string;
  centavos: number | null;
  placeholder?: string;
  onCambiar: (centavos: number) => void;
}) {
  // El texto se edita libre ("950."), y solo se guarda en centavos si es válido.
  const [texto, setTexto] = useState(centavos ? aTextoEditable(centavos) : "");
  const [previo, setPrevio] = useState(centavos);
  if (centavos !== previo) {
    setPrevio(centavos);
    if (aCentavos(texto) !== centavos) setTexto(centavos ? aTextoEditable(centavos) : "");
  }

  return (
    <label className="block">
      <span className="etiqueta text-suave">{etiqueta}</span>
      <span className="relative mt-1.5 block">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[1rem] font-medium text-suave">
          {prefijo}
        </span>
        <input
          value={texto}
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d.,]/g, "");
            setTexto(t);
            const v = aCentavos(t);
            onCambiar(v ?? 0);
          }}
          onFocus={(e) => e.currentTarget.select()}
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          autoFocus={enfocar}
          aria-invalid={resaltar || undefined}
          className={`numeros h-14 w-full rounded-xl border pr-3 ${resaltar ? "border-marca-700 bg-marca-50/60" : "border-linea"} text-[1.25rem] font-semibold outline-none placeholder:font-normal placeholder:text-suave/60 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 ${prefijo.length > 2 ? "pl-14" : "pl-10"}`}
        />
      </span>
    </label>
  );
}
