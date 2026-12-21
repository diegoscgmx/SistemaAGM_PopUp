import { Suspense } from "react";
import { cargarCatalogo, cargarOtrasFerias, cargarPromociones, exigirAdmin, idDeRuta } from "@/lib/admin/datos";
import { EditorPromociones } from "./EditorPromociones";

export const metadata = { title: "Promociones · Administración · AguaMarina" };

export default function PaginaPromociones({ params }: PageProps<"/admin/ferias/[id]/promociones">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Promociones params={params} />
    </Suspense>
  );
}

async function Promociones({ params }: Pick<PageProps<"/admin/ferias/[id]/promociones">, "params">) {
  const id = await idDeRuta(params);
  const { supabase } = await exigirAdmin();
  const [promociones, productos, origenes, diasR] = await Promise.all([
    cargarPromociones(supabase, id),
    cargarCatalogo(supabase, id, { conVendidos: false }),
    cargarOtrasFerias(supabase, id),
    supabase.from("feria_dias").select("id, fecha").eq("feria_id", id).order("fecha"),
  ]);
  if (diasR.error) throw new Error(`días: ${diasR.error.message}`);
  return <EditorPromociones feriaId={id} promociones={promociones} productos={productos} dias={diasR.data ?? []} origenes={origenes} />;
}
