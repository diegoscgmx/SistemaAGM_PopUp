import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { tituloPagina } from "@/components/admin/clases";
import { cargarOtrasFerias, exigirAdmin } from "@/lib/admin/datos";
import { FormFeria } from "../FormFeria";

export const metadata = { title: "Nueva feria · Administración · AguaMarina" };

export default function PaginaNuevaFeria() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-5 pb-16 md:px-6">
      <Link
        href="/admin/ferias"
        className="presionable -ml-2 inline-flex h-12 items-center gap-1 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:bg-marca-50"
      >
        <ChevronLeft className="size-[18px]" aria-hidden />
        Ferias
      </Link>
      <h1 className={`${tituloPagina} mt-1`}>Nueva feria</h1>
      <p className="mt-2 max-w-2xl text-[1rem] leading-relaxed text-suave">
        Cada fecha de la feria será una caja. Después de crearla, arma su catálogo con precios y, si aplica, sus promociones.
      </p>
      <div className="mt-8">
        <Suspense fallback={<div className="h-[560px] max-w-2xl animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
          <Formulario />
        </Suspense>
      </div>
    </main>
  );
}

async function Formulario() {
  const { supabase } = await exigirAdmin();
  const origenes = await cargarOtrasFerias(supabase);
  return <FormFeria origenes={origenes} />;
}
