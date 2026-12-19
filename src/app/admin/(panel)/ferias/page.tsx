import { ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { botonPrimario, tituloPagina, tituloSeccion } from "@/components/admin/clases";
import { EsqueletoPagina, Vacio } from "@/components/admin/ui";
import { cargarFerias, exigirAdmin, type FeriaEnLista } from "@/lib/admin/datos";
import { hoyEnManagua, plural, rangoFechas } from "@/lib/admin/formato";
import { formatoCordobas } from "@/lib/dinero";
import { PuntosDias } from "./PuntosDias";

export const metadata = { title: "Ferias · Administración · AguaMarina" };

export default function PaginaFerias() {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Ferias />
    </Suspense>
  );
}

async function Ferias() {
  const { supabase } = await exigirAdmin();
  const ferias = await cargarFerias(supabase);
  const hoy = hoyEnManagua();
  const vigentes = ferias.filter((f) => f.fechaFin >= hoy).sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
  const pasadas = ferias.filter((f) => f.fechaFin < hoy);

  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={tituloPagina}>Ferias</h1>
        <Link href="/admin/ferias/nueva" className={botonPrimario}>
          <Plus className="size-5" aria-hidden />
          Nueva feria
        </Link>
      </div>

      {ferias.length === 0 ? (
        <div className="mt-8">
          <Vacio titulo="Todavía no hay ferias">
            Una feria tiene sus fechas, su catálogo con precios y, si aplica, sus promociones. Cada fecha es una caja que abres y cierras.
          </Vacio>
        </div>
      ) : (
        <>
          <Grupo titulo="En curso y próximas" ferias={vigentes} vacio="No hay ferias programadas." />
          {pasadas.length > 0 && <Grupo titulo="Pasadas" ferias={pasadas} />}
        </>
      )}
    </main>
  );
}

function Grupo({ titulo, ferias, vacio }: { titulo: string; ferias: FeriaEnLista[]; vacio?: string }) {
  return (
    <section className="mt-10" aria-label={titulo}>
      <h2 className={tituloSeccion}>{titulo}</h2>
      {ferias.length === 0 ? (
        <p className="mt-3 text-[0.9375rem] text-suave">{vacio}</p>
      ) : (
        <ul className="mt-4 divide-y divide-linea rounded-2xl border border-linea">
          {ferias.map((f) => (
            <li key={f.id}>
              <Link href={`/admin/ferias/${f.id}`} className="flex min-h-20 items-center gap-4 px-4 py-4 hover:bg-marca-50/60 md:px-5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[1.0625rem] font-semibold text-texto">{f.nombre}</span>
                  <span className="mt-0.5 block truncate text-[0.875rem] text-suave">
                    {rangoFechas(f.fechaInicio, f.fechaFin)}
                    {f.lugar ? ` · ${f.lugar}` : ""}
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <PuntosDias dias={f.dias} />
                    <span className="text-[0.8125rem] text-suave">{plural(f.productos, "producto", "productos")}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="numeros block text-[1.0625rem] font-semibold text-texto">{formatoCordobas(f.total)}</span>
                  <span className="numeros block text-[0.8125rem] text-suave">{plural(f.ventas, "venta", "ventas")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-suave" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
