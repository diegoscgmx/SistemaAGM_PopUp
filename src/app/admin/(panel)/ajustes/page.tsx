import { Suspense } from "react";
import { tituloPagina, tituloSeccion } from "@/components/admin/clases";
import { cargarAjustes, exigirAdmin } from "@/lib/admin/datos";
import { fechaHora } from "@/lib/admin/formato";
import { TasaDolar } from "./TasaDolar";

export const metadata = { title: "Ajustes · Administración · AguaMarina" };

export default function PaginaAjustes() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6">
      <h1 className={tituloPagina}>Ajustes</h1>
      <section className="mt-8" aria-labelledby="titulo-tasa">
        <h2 id="titulo-tasa" className={tituloSeccion}>
          Tasa del dólar
        </h2>
        <p className="mt-1 max-w-2xl text-[0.9375rem] leading-relaxed text-suave">
          La caja la usa para cobrar en dólares y en la calculadora. El cambio se da siempre en córdobas. Cada venta guarda la tasa con la que se
          cobró, así que cambiarla no altera ventas pasadas.
        </p>
        <div className="mt-5">
          <Suspense fallback={<div className="h-48 max-w-md animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
            <Tasa />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

async function Tasa() {
  const { supabase } = await exigirAdmin();
  const { tasaDolar, actualizadoEn } = await cargarAjustes(supabase);
  return (
    <>
      <TasaDolar tasa={tasaDolar} />
      {actualizadoEn && <p className="mt-4 text-[0.8125rem] text-suave">Última actualización: {fechaHora(actualizadoEn)}</p>}
    </>
  );
}
