import { Banknote, CreditCard, DollarSign, Landmark, type LucideIcon } from "lucide-react";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";
import type { MetodoPago } from "@/lib/venta/calculo";

export const METODOS_PAGO: Record<MetodoPago, { nombre: string; Icono: LucideIcon }> = {
  efectivo: { nombre: "Efectivo", Icono: Banknote },
  dolares: { nombre: "Dólares", Icono: DollarSign },
  tarjeta: { nombre: "Tarjeta", Icono: CreditCard },
  transferencia: { nombre: "Transferencia", Icono: Landmark },
};

export interface TotalesPorMetodo {
  efectivo: number;
  /** Lo que entró en dólares (centavos de dólar). */
  dolaresRecibidos: number;
  /** Los córdobas que esos dólares cubrieron. Sin él no se muestra la nota. */
  dolares?: number;
  tarjeta: number;
  transferencia: number;
}

/** La cinta de cuatro cifras bajo el total vendido (un día o la feria entera). */
export function CintaMetodos({ totales: t }: { totales: TotalesPorMetodo }) {
  return (
    <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-linea bg-linea md:grid-cols-4">
      <Cifra metodo="efectivo" valor={formatoCordobas(t.efectivo)} />
      <Cifra
        metodo="dolares"
        valor={formatoDolares(t.dolaresRecibidos)}
        nota={t.dolares ? `cubrió ${formatoCordobas(t.dolares)}` : undefined}
      />
      <Cifra metodo="tarjeta" valor={formatoCordobas(t.tarjeta)} />
      <Cifra metodo="transferencia" valor={formatoCordobas(t.transferencia)} />
    </dl>
  );
}

function Cifra({ metodo, valor, nota }: { metodo: MetodoPago; valor: string; nota?: string }) {
  const { nombre, Icono } = METODOS_PAGO[metodo];
  return (
    <div className="bg-white px-4 py-4">
      <dt className="flex items-center gap-2 text-[0.8125rem] font-medium text-suave">
        <Icono className="size-4 text-marca-700" aria-hidden />
        {nombre}
      </dt>
      <dd className="numeros mt-1.5 text-[1.25rem] leading-tight font-semibold text-texto">{valor}</dd>
      {nota && <dd className="numeros mt-0.5 text-[0.8125rem] text-suave">{nota}</dd>}
    </div>
  );
}
