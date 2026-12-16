"use client";
import { useEffect } from "react";

// Falla al cargar la caja (casi siempre, señal débil en la feria). Los carritos
// quedan guardados en la tablet, así que reintentar no pierde nada.
export default function ErrorCaja({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-texto">No pudimos cargar la caja</h1>
        <p className="mt-3 text-base leading-relaxed text-suave">
          Revisa la señal e intenta otra vez. Los tickets a medias siguen guardados.
        </p>
        <button
          type="button"
          onClick={() => retry()}
          className="presionable mt-6 h-14 w-full rounded-xl bg-marca text-[1.0625rem] font-semibold text-tinta hover:bg-marca-hondo"
        >
          Reintentar
        </button>
      </div>
    </main>
  );
}
