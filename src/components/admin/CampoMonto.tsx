import type { ComponentProps } from "react";
import { campo } from "./clases";

// type="text" con inputMode decimal: type="number" acepta "1e3" y en algunos navegadores borra el valor al escribir una coma.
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
