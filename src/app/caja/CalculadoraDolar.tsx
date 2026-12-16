"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { aCentavos, aTextoEditable, dolaresParaCubrir, dolaresACordobas, formatoCordobas, formatoDolares, formatoMonto } from "@/lib/dinero";

/**
 * Calculadora de consulta para clientes que preguntan precios en dólares.
 * No toca la venta: el pago en dólares se registra en el cobro.
 */
export function CalculadoraDolar({ tasa, totalCentavos }: { tasa: number; totalCentavos: number }) {
  const [abierta, setAbierta] = useState(false);
  const [usd, setUsd] = useState("");
  const [cor, setCor] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const campoUsd = useRef<HTMLInputElement>(null);
  const reducir = useReducedMotion();
  const id = useId();
  const aCordobas = (usd: number) => dolaresACordobas(usd, tasa);
  // Redondea hacia arriba a propósito: el precio que se le dice al cliente en
  // dólares tiene que alcanzar cuando lo pague (igual que en el cobro).
  const aDolares = (cor: number) => dolaresParaCubrir(cor, tasa);

  useEffect(() => {
    if (!abierta) return;
    campoUsd.current?.focus();
    const fuera = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbierta(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierta(false);
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierta]);

  function escribirUsd(texto: string) {
    const t = texto.replace(/[^\d.,]/g, "");
    setUsd(t);
    const v = aCentavos(t);
    setCor(v ? formatoMonto(aCordobas(v)) : "");
  }

  function escribirCor(texto: string) {
    const t = texto.replace(/[^\d.,]/g, "");
    setCor(t);
    const v = aCentavos(t);
    setUsd(v ? formatoMonto(aDolares(v)) : "");
  }

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        onClick={() => setAbierta((a) => !a)}
        aria-expanded={abierta}
        aria-controls={id}
        className={`presionable inline-flex h-12 items-center gap-1.5 rounded-xl px-3 text-[0.9375rem] font-semibold hover:bg-tinta/10 ${
          abierta ? "bg-tinta/10" : ""
        }`}
      >
        <span aria-hidden>US$</span>
        <span className="sr-only">Calculadora de dólares</span>
      </button>

      <AnimatePresence>
        {abierta && (
          <motion.div
            id={id}
            role="dialog"
            aria-label="Calculadora de dólares"
            initial={reducir ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducir ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -2 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "top right" }}
            className="absolute top-[calc(100%+8px)] right-0 z-30 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-linea bg-white p-4 text-texto shadow-[0_18px_40px_-16px_rgb(6_42_43/0.35)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[1.0625rem] font-semibold">Precio en dólares</p>
                <p className="numeros mt-0.5 text-[0.8125rem] text-suave">1 US$ = {formatoCordobas(Math.round(tasa * 100))}</p>
              </div>
              <button
                type="button"
                onClick={() => setAbierta(false)}
                aria-label="Cerrar calculadora"
                className="presionable -mt-2 -mr-2 grid size-12 place-items-center rounded-xl text-suave hover:bg-panel hover:text-texto"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <Campo etiqueta="Córdobas" prefijo="C$" valor={cor} onCambiar={escribirCor} />
              <Campo etiqueta="Dólares" prefijo="US$" valor={usd} onCambiar={escribirUsd} entrada={campoUsd} />
            </div>

            {totalCentavos > 0 && (
              <button
                type="button"
                onClick={() => escribirCor(aTextoEditable(totalCentavos))}
                className="presionable mt-3 flex min-h-12 w-full flex-col items-start justify-center rounded-xl bg-panel px-3.5 py-2 text-left hover:bg-marca-50"
              >
                <span className="text-[0.8125rem] text-suave">Total del ticket</span>
                <span className="numeros text-[0.9375rem] font-semibold">
                  {formatoCordobas(totalCentavos)} = {formatoDolares(aDolares(totalCentavos))}
                </span>
              </button>
            )}
            <p className="mt-3 text-[0.8125rem] leading-snug text-suave">Para cobrar en dólares usa Cobrar → Efectivo → US$. El cambio siempre es en córdobas.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Campo({
  etiqueta,
  prefijo,
  valor,
  onCambiar,
  entrada,
}: {
  etiqueta: string;
  prefijo: string;
  valor: string;
  onCambiar: (texto: string) => void;
  entrada?: React.Ref<HTMLInputElement>;
}) {
  return (
    <label className="block">
      <span className="etiqueta text-suave">{etiqueta}</span>
      <span className="relative mt-1.5 block">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[1rem] font-medium text-suave">
          {prefijo}
        </span>
        <input
          ref={entrada}
          value={valor}
          onChange={(e) => onCambiar(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          className={`numeros h-14 w-full rounded-xl border border-linea pr-3 text-[1.375rem] font-semibold outline-none placeholder:font-normal placeholder:text-suave/60 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 ${
            prefijo.length > 2 ? "pl-14" : "pl-10"
          }`}
        />
      </span>
    </label>
  );
}
