import { Suspense } from "react";
import { tituloPagina } from "@/components/admin/clases";
import { EsqueletoPagina } from "@/components/admin/ui";
import { cargarPersonas, exigirAdmin } from "@/lib/admin/datos";
import { Vendedores } from "./Vendedores";

export const metadata = { title: "Vendedores · Administración · AguaMarina" };

export default function PaginaVendedores() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6">
      <h1 className={tituloPagina}>Vendedores</h1>
      <p className="mt-2 max-w-2xl text-[1rem] leading-relaxed text-suave">
        Quienes cobran en la tablet. Cada uno entra con su nombre y un PIN de 6 dígitos; tras 5 intentos fallidos queda bloqueado 15 minutos.
      </p>
      <div className="mt-6">
        <Suspense fallback={<EsqueletoPagina />}>
          <Lista />
        </Suspense>
      </div>
    </main>
  );
}

async function Lista() {
  const { admin, supabase } = await exigirAdmin();
  const personas = await cargarPersonas(supabase);
  return <Vendedores personas={personas} miId={admin.id} />;
}
