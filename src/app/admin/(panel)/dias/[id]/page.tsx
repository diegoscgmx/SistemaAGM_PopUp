import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EsqueletoPagina } from "@/components/admin/ui";
import { cargarDia, exigirAdmin, idDeRuta } from "@/lib/admin/datos";
import { hoyEnManagua } from "@/lib/admin/formato";
import { VistaDia } from "../VistaDia";

export const metadata = { title: "Caja del día · Administración" };

export default function PaginaDia({ params }: PageProps<"/admin/dias/[id]">) {
  return (
    <Suspense fallback={<EsqueletoPagina columnaCaja />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/admin/dias/[id]">, "params">) {
  const id = await idDeRuta(params);
  const { supabase } = await exigirAdmin();
  const detalle = await cargarDia(supabase, id);
  if (!detalle) notFound();
  return <VistaDia detalle={detalle} esHoy={detalle.dia.fecha === hoyEnManagua()} />;
}
