import { LayoutDashboard, LogOut } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { salir } from "@/app/login/acciones";
import type { DiaAbierto, Sesion } from "@/lib/venta/datos";
import { fechaLarga } from "@/lib/venta/textos";
import { CalculadoraDolar } from "./CalculadoraDolar";

export function BarraSuperior({
  sesion,
  dia,
  tasaDolar,
  totalCentavos = 0,
}: {
  sesion: Sesion;
  dia?: DiaAbierto;
  tasaDolar?: number;
  totalCentavos?: number;
}) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-4 bg-marca px-4 text-tinta md:px-6">
      <Logo blanco className="w-[118px]" />
      {dia && (
        <div className="min-w-0 border-l border-tinta/15 pl-4">
          <p className="truncate text-[0.9375rem] font-semibold leading-tight">{dia.feriaNombre}</p>
          <p className="truncate text-[0.8125rem] leading-tight text-tinta/75 first-letter:uppercase">
            {fechaLarga(dia.fecha)}
            {dia.feriaLugar ? ` · ${dia.feriaLugar}` : ""}
          </p>
        </div>
      )}
      <div className="ml-auto flex items-center gap-2">
        {tasaDolar ? <CalculadoraDolar tasa={tasaDolar} totalCentavos={totalCentavos} /> : null}
        <span className="hidden text-[0.9375rem] font-medium sm:inline">{sesion.nombre}</span>
        {sesion.rol === "admin" && (
          // Quien administra vuelve al panel desde la caja con un toque.
          <Link
            href="/admin"
            aria-label="Volver al panel de administración"
            className="presionable group inline-flex h-12 items-center rounded-xl px-1"
          >
            <span className="etiqueta inline-flex items-center gap-1.5 rounded-full bg-tinta/10 px-2.5 py-1 transition-colors duration-150 group-hover:bg-tinta/20">
              <LayoutDashboard className="size-3.5" aria-hidden />
              Admin
            </span>
          </Link>
        )}
        <form action={salir}>
          <button
            type="submit"
            className="presionable ml-1 inline-flex h-12 items-center gap-2 rounded-xl px-3 text-[0.9375rem] font-medium hover:bg-tinta/10"
          >
            <LogOut className="size-[18px]" aria-hidden />
            Salir
          </button>
        </form>
      </div>
    </header>
  );
}
