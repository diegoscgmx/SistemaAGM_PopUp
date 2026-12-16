import type { Sesion } from "@/lib/venta/datos";
import { BarraSuperior } from "./BarraSuperior";

export function SinCaja({ sesion }: { sesion: Sesion }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <BarraSuperior sesion={sesion} />
      <main className="grid flex-1 place-items-center px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold text-texto">La caja está cerrada</h1>
          <p className="mt-3 text-base leading-relaxed text-suave">
            {sesion.rol === "admin"
              ? "No hay ningún día de feria con la caja abierta. Abre el día desde el panel de administración para empezar a vender."
              : "Todavía no se abrió la caja de hoy. Pide a la administradora que abra el día y luego recarga esta pantalla."}
          </p>
        </div>
      </main>
    </div>
  );
}
