import { Suspense } from "react";
import { PanelMarca } from "@/components/PanelMarca";
import { AccesoAdmin, VolverALaCaja } from "./AccesoAdmin";

export const metadata = { title: "Administración · AguaMarina" };

export default function PaginaAccesoAdmin({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1">
      <PanelMarca rotulo="Administración" />
      <section className="flex flex-col px-6 pt-10 pb-6 md:px-12 md:pt-12">
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-[400px]">
            <Suspense fallback={<div className="h-[440px]" aria-busy="true" />}>
              <Formulario searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <div className="mx-auto mt-10 w-full max-w-[400px]">
          <VolverALaCaja />
        </div>
      </section>
    </main>
  );
}

async function Formulario({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { enlace } = await searchParams;
  return <AccesoAdmin enlaceVencido={enlace === "vencido"} />;
}
