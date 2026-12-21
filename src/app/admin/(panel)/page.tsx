import { ArrowRight, CalendarPlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { botonBorde, botonCaja, tituloPagina, tituloSeccion } from "@/components/admin/clases";
import { EsqueletoPagina, Vacio } from "@/components/admin/ui";
import { cargarDia, cargarHoy, exigirAdmin } from "@/lib/admin/datos";
import { fechaLargaAdmin } from "@/lib/admin/formato";
import { FilaDia } from "./dias/FilaDia";
import { VistaDia } from "./dias/VistaDia";

export const metadata = { title: "Hoy · Administración · AguaMarina" };

export default function PaginaHoy() {
  return (
    <Suspense fallback={<EsqueletoPagina columnaCaja />}>
      <Hoy />
    </Suspense>
  );
}

async function Hoy() {
  const { supabase } = await exigirAdmin();
  const hoy = await cargarHoy(supabase);

  if (hoy.tipo === "abierto") {
    const detalle = await cargarDia(supabase, hoy.diaId);
    // El día desapareció entre las dos consultas (otra admin lo cambió): se vuelve a leer todo.
    if (!detalle) redirect("/admin");
    return <VistaDia detalle={detalle} esHoy />;
  }

  const deHoy = hoy.porAbrir.find((d) => d.fecha === hoy.hoy);
  const siguientes = hoy.porAbrir.filter((d) => d !== deHoy);

  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6">
      <p className="text-[0.9375rem] font-medium text-suave">{fechaLargaAdmin(hoy.hoy)}</p>
      <h1 className={`${tituloPagina} mt-1`}>La caja está cerrada</h1>

      {!hoy.hayFerias ? (
        <div className="mt-8">
          <Vacio
            titulo="Todavía no hay ferias"
            accion={
              <Link href="/admin/ferias/nueva" className={`${botonCaja} w-auto px-8`}>
                <CalendarPlus className="size-5" aria-hidden />
                Crear la primera feria
              </Link>
            }
          >
            Crea la feria con sus fechas, arma su catálogo y da de alta a los vendedores. Luego abres la caja del día desde aquí.
          </Vacio>
        </div>
      ) : (
        <>
          {deHoy ? (
            <section aria-label="Caja de hoy" className="mt-6 rounded-3xl bg-marca p-5 text-tinta md:flex md:items-center md:gap-6 md:p-6">
              <div className="min-w-0 flex-1">
                <p className="text-[0.9375rem] font-semibold">Hoy toca</p>
                <p className="mt-1 text-[1.5rem] leading-tight font-semibold">{deHoy.feria}</p>
                {deHoy.lugar && <p className="mt-0.5 text-[0.9375rem] text-tinta/80">{deHoy.lugar}</p>}
              </div>
              <Link
                href={`/admin/dias/${deHoy.id}`}
                className="presionable mt-5 inline-flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-tinta px-6 text-[1.1875rem] font-semibold text-white hover:bg-marca-900 md:mt-0 md:w-auto"
              >
                Abrir la caja de hoy
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            </section>
          ) : (
            <p className="mt-3 max-w-xl text-[1rem] leading-relaxed text-suave">
              No hay caja programada para hoy. Cuando sea el día de una feria, ábrela desde aquí o desde la feria.
            </p>
          )}

          <div className="mt-10 grid gap-10 lg:grid-cols-2">
            <section aria-labelledby="titulo-proximos">
              <h2 id="titulo-proximos" className={tituloSeccion}>
                Próximos días
              </h2>
              {siguientes.length ? (
                <ul className="mt-4 divide-y divide-linea rounded-2xl border border-linea">
                  {siguientes.map((d) => (
                    <FilaDia key={d.id} dia={d} />
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[0.9375rem] text-suave">
                  No hay más días por abrir.{" "}
                  <Link href="/admin/ferias/nueva" className="font-semibold text-marca-700 underline underline-offset-4 hover:text-marca-900">
                    Crear una feria
                  </Link>
                </p>
              )}
            </section>
            <section aria-labelledby="titulo-cierres">
              <h2 id="titulo-cierres" className={tituloSeccion}>
                Últimos cierres
              </h2>
              {hoy.cerrados.length ? (
                <ul className="mt-4 divide-y divide-linea rounded-2xl border border-linea">
                  {hoy.cerrados.map((d) => (
                    <FilaDia key={d.id} dia={d} />
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[0.9375rem] text-suave">Aún no se ha cerrado ninguna caja.</p>
              )}
            </section>
          </div>
          <Link href="/admin/ferias" className={`${botonBorde} mt-10`}>
            Ver todas las ferias
            <ArrowRight className="size-[18px]" aria-hidden />
          </Link>
        </>
      )}
    </main>
  );
}
