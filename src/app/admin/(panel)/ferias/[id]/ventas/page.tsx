import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { cargarFacturar, exigirAdmin } from "@/lib/admin/datos";
import { ResumenVentas } from "./ResumenVentas";

export const metadata = { title: "Ventas · Administración · AguaMarina" };

export default function PaginaVentas({ params }: PageProps<"/admin/ferias/[id]/ventas">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Ventas params={params} />
    </Suspense>
  );
}

async function Ventas({ params }: Pick<PageProps<"/admin/ferias/[id]/ventas">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const datos = await cargarFacturar(supabase, id);
  if (!datos) notFound();
  return <ResumenVentas feria={datos.feria} dias={datos.dias} filas={datos.filas} />;
}
