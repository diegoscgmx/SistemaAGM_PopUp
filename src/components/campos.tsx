"use client";
import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

/** Campo de 56px del sistema: borde línea, foco turquesa profundo con anillo. */
export const CLASE_CAMPO =
  "h-14 w-full rounded-xl border border-linea bg-white px-4 text-[1.0625rem] text-texto outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-suave/70 focus:border-marca-700 focus:ring-4 focus:ring-marca-100 aria-[invalid=true]:border-error/60 aria-[invalid=true]:focus:ring-error-fondo";

/** Etiqueta en mayúsculas espaciadas encima del campo, con un extra opcional a la derecha. */
export function EtiquetaCampo({ htmlFor, children, extra }: { htmlFor: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="flex min-h-6 items-end justify-between gap-3">
      <label htmlFor={htmlFor} className="etiqueta text-suave">
        {children}
      </label>
      {extra}
    </div>
  );
}

/**
 * Contraseña con botón para verla (se escribe a menudo en el celular, donde un
 * error de dedo no se nota) y aviso de mayúsculas activadas dentro del campo,
 * para que nada se mueva al aparecer.
 */
export function CampoContrasena({ className = "", ...props }: Omit<ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);

  const revisarMayusculas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // getModifierState no existe en algunos teclados virtuales: ahí no se avisa.
    if (typeof e.getModifierState === "function") setMayusculas(e.getModifierState("CapsLock"));
  };

  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onKeyDown={(e) => {
          revisarMayusculas(e);
          props.onKeyDown?.(e);
        }}
        onKeyUp={revisarMayusculas}
        onBlur={(e) => {
          setMayusculas(false);
          props.onBlur?.(e);
        }}
        className={`${CLASE_CAMPO} ${mayusculas ? "pr-36" : "pr-14"} ${className}`}
      />
      {mayusculas && (
        <span className="etiqueta pointer-events-none absolute top-1/2 right-14 -translate-y-1/2 rounded-full bg-panel px-2.5 py-1 text-marca-800">
          Mayús. activadas
        </span>
      )}
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        className="presionable absolute top-1 right-1 grid size-12 place-items-center rounded-lg text-suave hover:bg-marca-50 hover:text-marca-800"
      >
        {visible ? (
          <EyeOff className="size-5" strokeWidth={1.75} aria-hidden />
        ) : (
          <Eye className="size-5" strokeWidth={1.75} aria-hidden />
        )}
      </button>
    </div>
  );
}
