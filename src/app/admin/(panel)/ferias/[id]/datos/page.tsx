import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { cargarFeria, exigirAdmin } from "@/lib/admin/datos";
import { FormFeria } from "../../FormFeria";

export const metadata = { title: "Datos de la feria · Administración · AguaMarina" };

export default function PaginaDatosFeria({ params }: PageProps<"/admin/ferias/[id]/datos">) {
  return (
    <Suspense fallback={<div className="h-[560px] max-w-2xl animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Datos params={params} />
    </Suspense>
  );
}

async function Datos({ params }: Pick<PageProps<"/admin/ferias/[id]/datos">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const datos = await cargarFeria(supabase, id);
  if (!datos) notFound();
  const sinCaja = datos.dias.every((d) => d.estado === "pendiente");
  return <FormFeria key={datos.feria.id} feria={datos.feria} sinCaja={sinCaja} />;
}
