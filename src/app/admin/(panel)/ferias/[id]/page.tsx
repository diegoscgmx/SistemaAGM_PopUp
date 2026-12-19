import { Banknote, CreditCard, DollarSign, Landmark } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { z } from "zod";
import { tituloSeccion } from "@/components/admin/clases";
import { ChipDiferencia, ChipEstado, ChipPromo, Vacio } from "@/components/admin/ui";
import { cargarFeria, cargarReporteFeria, exigirAdmin, type DiaFeria } from "@/lib/admin/datos";
import { hoyEnManagua, partesFecha, plural } from "@/lib/admin/formato";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";
import { TablaFacturacion, TablaPromos } from "../../dias/VistaDia";

export const metadata = { title: "Feria · Administración · AguaMarina" };

export default function PaginaFeria({ params }: PageProps<"/admin/ferias/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Resumen params={params} />
    </Suspense>
  );
}

async function Resumen({ params }: Pick<PageProps<"/admin/ferias/[id]">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const datos = await cargarFeria(supabase, id);
  if (!datos) notFound();
  const { dias } = datos;
  const conCaja = dias.filter((d) => d.estado !== "pendiente");
  const reporte = await cargarReporteFeria(supabase, conCaja.map((d) => d.id));
  const hoy = hoyEnManagua();

  const suma = (f: (d: DiaFeria) => number) => dias.reduce((s, d) => s + f(d), 0);
  const total = suma((d) => d.resumen.total);
  const ventas = suma((d) => d.resumen.ventasValidas);
  const anuladas = suma((d) => d.resumen.ventasAnuladas);
  const descuento = suma((d) => d.resumen.descuento);

  return (
    <div>
      <section aria-labelledby="titulo-dias">
        <h2 id="titulo-dias" className={tituloSeccion}>
          Días
        </h2>
        <p className="mt-1 text-[0.9375rem] text-suave">Cada día es una caja. Toca uno para abrirlo, ver sus ventas o cerrarlo.</p>
        <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3">
          {dias.map((d) => {
            const f = partesFecha(d.fecha);
            const esHoy = d.fecha === hoy;
            return (
              <li key={d.id}>
                <Link
                  href={`/admin/dias/${d.id}`}
                  className={`presionable flex h-full min-h-[152px] flex-col rounded-2xl border p-4 hover:border-marca hover:bg-marca-50/50 ${
                    d.estado === "abierto" ? "border-marca bg-marca-50 ring-1 ring-marca" : "border-linea bg-white"
                  }`}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="leading-none">
                      <span className="block text-[0.8125rem] font-medium text-suave">
                        {f.semana}
                        {esHoy ? " · hoy" : ""}
                      </span>
                      <span className="numeros mt-1 block text-[1.75rem] font-semibold text-texto">
                        {f.dia} <span className="text-[1rem] font-medium text-suave">{f.mes}</span>
                      </span>
                    </span>
                  </span>
                  <ChipEstado estado={d.estado} className="mt-3 self-start" />
                  <span className="mt-auto pt-3">
                    {d.estado === "pendiente" ? (
                      <span className="text-[0.875rem] text-suave">Sin ventas</span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="numeros text-[1.0625rem] font-semibold text-texto">{formatoCordobas(d.resumen.total)}</span>
                        {d.estado === "cerrado" && <ChipDiferencia centavos={d.diferencia} />}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="titulo-reporte" className="mt-12">
        <h2 id="titulo-reporte" className={tituloSeccion}>
          Reporte de la feria
        </h2>
        {conCaja.length === 0 ? (
          <div className="mt-4">
            <Vacio titulo="Aún no hay nada que reportar">Cuando se abra la primera caja, aquí verás lo vendido por día, por método, por producto y por vendedor.</Vacio>
          </div>
        ) : (
          <>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <div>
                <p className="text-[0.9375rem] font-medium text-suave">Vendido en total</p>
                <p className="numeros mt-1 text-[2.25rem] leading-none font-semibold tracking-[-0.02em] text-texto">{formatoCordobas(total)}</p>
              </div>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 text-[0.9375rem] text-suave">
                <span className="numeros">{plural(ventas, "venta", "ventas")}</span>
                {anuladas > 0 && <span className="numeros">· {plural(anuladas, "anulada", "anuladas")}</span>}
                {descuento > 0 && <ChipPromo>Descuentos {formatoCordobas(descuento)}</ChipPromo>}
              </p>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-linea bg-linea md:grid-cols-4">
              <Celda icono={<Banknote />} nombre="Efectivo" valor={formatoCordobas(suma((d) => d.resumen.efectivo))} />
              <Celda icono={<DollarSign />} nombre="Dólares" valor={formatoDolares(suma((d) => d.resumen.dolaresRecibidos))} />
              <Celda icono={<CreditCard />} nombre="Tarjeta" valor={formatoCordobas(suma((d) => d.resumen.tarjeta))} />
              <Celda icono={<Landmark />} nombre="Transferencia" valor={formatoCordobas(suma((d) => d.resumen.transferencia))} />
            </dl>

            {reporte.vendedores.length > 0 && (
              <>
                <h3 className="mt-10 text-[1.0625rem] font-semibold text-texto">Por vendedor</h3>
                <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
                  {reporte.vendedores.map((v) => (
                    <li key={v.nombre} className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="truncate text-[0.9375rem] font-medium text-texto">{v.nombre}</span>
                      <span className="text-right">
                        <span className="numeros block text-[0.9375rem] font-semibold">{formatoCordobas(v.total)}</span>
                        <span className="numeros block text-[0.8125rem] text-suave">{plural(v.ventas, "venta", "ventas")}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {reporte.facturacion.length > 0 && (
              <>
                <h3 className="mt-10 text-[1.0625rem] font-semibold text-texto">Por producto</h3>
                <p className="mt-1 text-[0.9375rem] text-suave">Todos los días juntos, sin ventas anuladas.</p>
                <TablaFacturacion filas={reporte.facturacion} />
              </>
            )}
            {reporte.promos.length > 0 && (
              <>
                <h3 className="mt-10 text-[1.0625rem] font-semibold text-texto">Promociones aplicadas</h3>
                <TablaPromos filas={reporte.promos} />
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Celda({ icono, nombre, valor }: { icono: ReactNode; nombre: string; valor: string }) {
  return (
    <div className="bg-white px-4 py-4">
      <dt className="flex items-center gap-2 text-[0.8125rem] font-medium text-suave [&_svg]:size-4 [&_svg]:text-marca-700">
        {icono}
        {nombre}
      </dt>
      <dd className="numeros mt-1.5 text-[1.25rem] leading-tight font-semibold text-texto">{valor}</dd>
    </div>
  );
}
