import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { cargarFacturar, exigirAdmin } from "@/lib/admin/datos";
import { ResumenFacturar } from "./ResumenFacturar";

export const metadata = { title: "Facturar · Administración · AguaMarina" };

export default function PaginaFacturar({ params }: PageProps<"/admin/ferias/[id]/facturar">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Facturar params={params} />
    </Suspense>
  );
}

async function Facturar({ params }: Pick<PageProps<"/admin/ferias/[id]/facturar">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const { dias, filas } = await cargarFacturar(supabase, id);
  return <ResumenFacturar dias={dias} filas={filas} />;
}
