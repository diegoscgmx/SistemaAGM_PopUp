"use client";
import { Check } from "lucide-react";

/** Botones de radio con aspecto de pestañas; la elegida lleva check para no depender del color. */
export function Segmentado<T extends string>({
  opciones,
  valor,
  onCambio,
  etiquetaGrupo,
  deshabilitado,
}: {
  opciones: { valor: T; texto: string; deshabilitada?: boolean }[];
  valor: T;
  onCambio: (v: T) => void;
  etiquetaGrupo: string;
  deshabilitado?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={etiquetaGrupo} className="inline-flex flex-wrap gap-1 rounded-xl bg-panel p-1">
      {opciones.map((o) => {
        const elegido = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={elegido}
            disabled={deshabilitado || o.deshabilitada}
            onClick={() => onCambio(o.valor)}
            className={`presionable inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-[0.9375rem] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
              elegido ? "bg-white text-texto ring-1 ring-marca-700" : "text-suave hover:text-texto"
            }`}
          >
            {elegido && <Check className="size-4 text-marca-700" aria-hidden />}
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}
