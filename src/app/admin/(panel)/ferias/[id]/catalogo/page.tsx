import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { cargarCatalogo, cargarOtrasFerias, exigirAdmin } from "@/lib/admin/datos";
import { EditorCatalogo } from "./EditorCatalogo";

export const metadata = { title: "Catálogo · Administración · AguaMarina" };

export default function PaginaCatalogo({ params }: PageProps<"/admin/ferias/[id]/catalogo">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-panel" aria-busy="true" />}>
      <Catalogo params={params} />
    </Suspense>
  );
}

async function Catalogo({ params }: Pick<PageProps<"/admin/ferias/[id]/catalogo">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const [productos, origenes] = await Promise.all([cargarCatalogo(supabase, id), cargarOtrasFerias(supabase, id)]);
  return <EditorCatalogo feriaId={id} productos={productos} origenes={origenes} />;
}
