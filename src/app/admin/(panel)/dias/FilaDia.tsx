import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ChipDiferencia } from "@/components/admin/ui";
import type { DiaEnLista } from "@/lib/admin/datos";
import { fechaCorta, partesFecha, plural } from "@/lib/admin/formato";
import { formatoCordobas } from "@/lib/dinero";

/** Ficha de fecha (día grande, mes y semana) + feria + lo vendido o el cuadre. */
export function FilaDia({ dia }: { dia: DiaEnLista }) {
  const f = partesFecha(dia.fecha);
  return (
    <li>
      <Link href={`/admin/dias/${dia.id}`} className="flex min-h-[72px] items-center gap-4 px-4 py-3 hover:bg-marca-50/60" aria-label={`${fechaCorta(dia.fecha)}, ${dia.feria}`}>
        <span className="grid w-12 shrink-0 justify-items-center leading-none">
          <span className="text-[0.75rem] font-medium text-suave">{f.semana}</span>
          <span className="numeros mt-0.5 text-[1.375rem] font-semibold text-texto">{f.dia}</span>
          <span className="text-[0.75rem] font-medium text-suave">{f.mes}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.9375rem] font-semibold text-texto">{dia.feria}</span>
          <span className="block truncate text-[0.8125rem] text-suave">
            {dia.estado === "cerrado" ? plural(dia.ventas, "venta", "ventas") : (dia.lugar ?? "Sin abrir")}
          </span>
        </span>
        {dia.estado === "cerrado" ? (
          <span className="grid shrink-0 justify-items-end gap-1">
            <span className="numeros text-[0.9375rem] font-semibold">{formatoCordobas(dia.total)}</span>
            <ChipDiferencia centavos={dia.diferencia} />
          </span>
        ) : (
          <ArrowRight className="size-5 shrink-0 text-marca-700" aria-hidden />
        )}
      </Link>
    </li>
  );
}
