import type { ComponentProps } from "react";
import { campo } from "./clases";

/** Campo de monto con prefijo ("C$" o "US$") en suave y número en 600, teclado decimal. */
export function CampoMonto({
  prefijo = "C$",
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type" | "inputMode"> & { prefijo?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[1.0625rem] font-semibold text-suave" aria-hidden>
        {prefijo}
      </span>
      <input
        {...props}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={`${campo} numeros font-semibold ${prefijo.length > 2 ? "pl-14" : "pl-11"} ${className}`}
      />
    </div>
  );
}
