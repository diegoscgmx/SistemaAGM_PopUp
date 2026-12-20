"use client";
import { Minus, Plus, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { formatoCordobas } from "@/lib/dinero";
import type { VentaCalculada } from "@/lib/venta/calculo";
import { etiquetaPromo, textoAviso } from "@/lib/venta/textos";

interface Props {
  venta: VentaCalculada;
  onCantidad: (productoId: string, cantidad: number) => void;
  onVaciar: () => void;
  /** Con total C$0 (solo regalías) se registra directo, sin pantalla de cobro. */
  onCobrar: () => void;
  enviando?: boolean;
}

export function Ticket({ venta, onCantidad, onVaciar, onCobrar, enviando = false }: Props) {
  const vacio = venta.lineas.length === 0;
  // Vaciar pide un segundo toque: está junto a Cobrar y un roce no debe borrar la venta.
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    if (!confirmando) return;
    const t = setTimeout(() => setConfirmando(false), 3000);
    return () => clearTimeout(t);
  }, [confirmando]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 md:px-5">
        {vacio ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <p className="text-[1.0625rem] font-semibold text-texto">Ticket vacío</p>
            <p className="mt-2 max-w-[16rem] text-[0.9375rem] leading-relaxed text-suave">
              Toca un producto del catálogo, o escribe su código y presiona Enter.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-linea">
            {venta.lineas.map((l) => (
              <li key={l.producto.id} className="py-3.5 [animation:entrar-linea_200ms_var(--ease-salida)]">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.9375rem] leading-snug font-medium text-texto">{l.producto.nombre}</p>
                    <p className="numeros mt-0.5 text-[0.8125rem] text-suave">
                      {l.producto.codigo} · {l.producto.precioCentavos === 0 ? "Regalía" : `${formatoCordobas(l.producto.precioCentavos)} c/u`}
                    </p>
                  </div>
                  <p className="numeros pt-0.5 text-[0.9375rem] font-semibold text-texto">
                    {formatoCordobas(l.subtotalCentavos)}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="flex items-center rounded-xl border border-linea bg-white">
                    <BotonCantidad
                      etiqueta={l.cantidad === 1 ? `Quitar ${l.producto.nombre}` : `Restar uno de ${l.producto.nombre}`}
                      onPress={() => onCantidad(l.producto.id, l.cantidad - 1)}
                    >
                      {l.cantidad === 1 ? <Trash2 className="size-[18px]" aria-hidden /> : <Minus className="size-[18px]" aria-hidden />}
                    </BotonCantidad>
                    <span className="numeros w-10 text-center text-[1.0625rem] font-semibold" aria-label={`Cantidad ${l.cantidad}`}>
                      {l.cantidad}
                    </span>
                    <BotonCantidad etiqueta={`Sumar uno de ${l.producto.nombre}`} onPress={() => onCantidad(l.producto.id, l.cantidad + 1)}>
                      <Plus className="size-[18px]" aria-hidden />
                    </BotonCantidad>
                  </div>
                  {l.promocion && (
                    <p className="numeros flex items-center gap-1.5 rounded-lg bg-oro-fondo px-2.5 py-1.5 text-[0.8125rem] font-semibold text-oro">
                      <span>{l.promocion.nombre}</span>
                      <span>−{formatoCordobas(l.descuentoCentavos)}</span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {venta.avisos.length > 0 && (
        <div className="mx-4 mb-3 space-y-2 md:mx-5">
          {venta.avisos.map((a) => (
            <p
              key={a.promocion.id}
              className="flex items-center gap-2.5 rounded-xl border border-oro-linea bg-oro-fondo px-3.5 py-2.5 text-[0.875rem] leading-snug text-oro"
            >
              <Sparkles className="size-[18px] shrink-0" aria-hidden />
              <span>
                <strong className="font-semibold">{a.promocion.nombre}</strong>
                {a.promocion.nombre.includes(etiquetaPromo(a.promocion)) ? "" : ` (${etiquetaPromo(a.promocion)})`}: {textoAviso(a)}
              </span>
            </p>
          ))}
        </div>
      )}

      <footer className="border-t border-linea bg-white px-4 pt-3 pb-4 md:px-5">
        <dl className="space-y-1 text-[0.9375rem]">
          {venta.descuentoCentavos > 0 && (
            <>
              <div className="flex justify-between text-suave">
                <dt>Subtotal</dt>
                <dd className="numeros">{formatoCordobas(venta.subtotalCentavos)}</dd>
              </div>
              <div className="flex justify-between font-medium text-oro">
                <dt>Promociones</dt>
                <dd className="numeros">−{formatoCordobas(venta.descuentoCentavos)}</dd>
              </div>
            </>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <dt className="text-[1rem] font-semibold text-texto">
              Total{" "}
              <span className="font-normal text-suave">
                · {venta.unidades} {venta.unidades === 1 ? "pieza" : "piezas"}
              </span>
            </dt>
            <dd className="numeros text-[1.75rem] leading-none font-semibold text-texto">
              {formatoCordobas(venta.totalCentavos)}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex gap-2">
          {!vacio && (
            <button
              type="button"
              onClick={() => {
                if (confirmando) {
                  setConfirmando(false);
                  onVaciar();
                } else setConfirmando(true);
              }}
              aria-label={confirmando ? "Confirmar: vaciar ticket" : "Vaciar ticket"}
              className={`presionable grid h-16 shrink-0 place-items-center rounded-2xl border text-[0.9375rem] font-semibold ${
                confirmando
                  ? "border-error bg-error px-4 text-white"
                  : "w-16 border-linea text-suave hover:border-error/30 hover:bg-error-fondo hover:text-error"
              }`}
            >
              {confirmando ? "¿Vaciar?" : <Trash2 className="size-5" aria-hidden />}
            </button>
          )}
          <button
            type="button"
            disabled={vacio || enviando}
            onClick={onCobrar}
            className="presionable h-16 flex-1 rounded-2xl bg-marca text-[1.1875rem] font-semibold text-tinta shadow-[0_6px_16px_-8px_rgb(26_116_119/0.6)] hover:bg-marca-hondo disabled:bg-panel disabled:text-suave disabled:shadow-none"
          >
            {vacio ? "Cobrar" : venta.totalCentavos === 0 ? "Registrar regalía" : `Cobrar ${formatoCordobas(venta.totalCentavos)}`}
          </button>
        </div>
      </footer>
    </div>
  );
}

function BotonCantidad({
  children,
  etiqueta,
  onPress,
}: {
  children: React.ReactNode;
  etiqueta: string;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={onPress}
      className="presionable grid size-12 place-items-center rounded-xl text-texto hover:bg-marca-50"
    >
      {children}
    </button>
  );
}
