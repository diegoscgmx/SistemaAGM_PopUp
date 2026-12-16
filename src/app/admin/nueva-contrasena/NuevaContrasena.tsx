"use client";
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CampoContrasena, EtiquetaCampo } from "@/components/campos";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/admin/reglas";
import { guardarContrasena } from "../acciones";

export function NuevaContrasena({ nombre, correo }: { nombre: string; correo: string | null }) {
  const router = useRouter();
  const [contrasena, setContrasena] = useState("");
  const [repetida, setRepetida] = useState("");
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const largoBien = contrasena.length >= LARGO_MINIMO_CONTRASENA;
  const coinciden = repetida.length > 0 && repetida === contrasena;
  const listo = largoBien && coinciden;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // Enter en el teclado envía aunque el botón esté bloqueado: se frena aquí también.
        if (!listo || enviando) return;
        setError(null);
        iniciar(async () => {
          const r = await guardarContrasena(contrasena, repetida).catch(() => ({
            ok: false as const,
            mensaje: "Sin conexión. Revisa la señal e intenta otra vez.",
          }));
          if (r.ok) {
            router.replace("/admin");
            router.refresh();
          } else setError(r.mensaje);
        });
      }}
    >
      <h1 className="text-[1.75rem] leading-tight font-semibold text-balance text-texto">Crea tu contraseña nueva</h1>
      <p className="mt-2 text-base leading-relaxed text-pretty text-suave">
        Hola, {nombre.split(" ")[0]}. Con esta vas a entrar de ahora en adelante.
      </p>

      {/* Para que el gestor de contraseñas la guarde con el correo correcto. */}
      {correo && (
        <input type="email" name="usuario" autoComplete="username" value={correo} readOnly hidden />
      )}

      <div className="mt-8">
        <EtiquetaCampo htmlFor="nueva">Contraseña nueva</EtiquetaCampo>
        <div className="mt-2">
          <CampoContrasena
            id="nueva"
            name="nueva"
            autoComplete="new-password"
            enterKeyHint="next"
            value={contrasena}
            onChange={(e) => {
              setContrasena(e.target.value);
              if (error) setError(null);
            }}
            aria-describedby="regla-largo"
          />
        </div>
        <Requisito id="regla-largo" cumplido={largoBien}>
          Al menos {LARGO_MINIMO_CONTRASENA} caracteres
        </Requisito>
      </div>

      <div className="mt-4">
        <EtiquetaCampo htmlFor="repetida">Repítela</EtiquetaCampo>
        <div className="mt-2">
          <CampoContrasena
            id="repetida"
            name="repetida"
            autoComplete="new-password"
            enterKeyHint="done"
            value={repetida}
            onChange={(e) => {
              setRepetida(e.target.value);
              if (error) setError(null);
            }}
            aria-describedby="regla-igual"
          />
        </div>
        <Requisito id="regla-igual" cumplido={coinciden}>
          Las dos son iguales
        </Requisito>
      </div>

      <button
        type="submit"
        // Bloqueado hasta que los dos requisitos estén marcados (como el botón Cobrar sin piezas).
        disabled={!listo || enviando}
        aria-busy={enviando}
        aria-describedby="regla-largo regla-igual"
        className={`presionable mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[1.0625rem] font-semibold ${
          listo
            ? "bg-marca text-tinta hover:bg-marca-hondo disabled:cursor-progress disabled:opacity-70"
            : "cursor-not-allowed bg-panel text-suave"
        }`}
      >
        {enviando ? (
          <>
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
            Guardando…
          </>
        ) : (
          "Guardar y entrar"
        )}
      </button>
      <p aria-live="polite" className="mt-4 flex min-h-12 items-start gap-2 text-[0.9375rem] leading-snug text-error">
        {error && (
          <>
            <CircleAlert className="mt-px size-[18px] shrink-0" strokeWidth={2} aria-hidden />
            <span>{error}</span>
          </>
        )}
      </p>
    </form>
  );
}

/** Requisito que se marca mientras escribe: cambia icono, color y peso, no solo el color. */
function Requisito({ id, cumplido, children }: { id: string; cumplido: boolean; children: React.ReactNode }) {
  return (
    <p
      id={id}
      className={`mt-2 flex items-center gap-2 text-[0.8125rem] transition-colors duration-150 ${
        cumplido ? "font-semibold text-marca-800" : "text-suave"
      }`}
    >
      <span
        aria-hidden
        className={`grid size-[18px] place-items-center rounded-full border transition-[background-color,border-color] duration-150 ${
          cumplido ? "border-marca-700 bg-marca-700 text-white" : "border-linea bg-white"
        }`}
      >
        <Check
          className={`size-3 transition-[opacity,scale] duration-150 ease-[var(--ease-salida)] ${cumplido ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
          strokeWidth={3}
        />
      </span>
      {children}
      <span className="sr-only">{cumplido ? "(cumplido)" : "(falta)"}</span>
    </p>
  );
}
