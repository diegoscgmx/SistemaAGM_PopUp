import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { tituloPagina } from "@/components/admin/clases";
import { exigirAdmin } from "@/lib/admin/datos";
import { rangoFechas } from "@/lib/admin/formato";
import { TabsFeria } from "./TabsFeria";

export default function LayoutFeria({ children, params }: LayoutProps<"/admin/ferias/[id]">) {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-5 pb-16 md:px-6 print:max-w-none print:p-0">
      <Link
        href="/admin/ferias"
        className="presionable -ml-2 inline-flex h-12 print:hidden items-center gap-1 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:bg-marca-50"
      >
        <ChevronLeft className="size-[18px]" aria-hidden />
        Ferias
      </Link>
      <Suspense fallback={<div className="mt-1 h-[124px]" aria-busy="true" />}>
        <Encabezado params={params} />
      </Suspense>
      <div className="mt-8 print:mt-4">{children}</div>
    </main>
  );
}

async function Encabezado({ params }: Pick<LayoutProps<"/admin/ferias/[id]">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await exigirAdmin();
  const [feriaR, prodR, promoR] = await Promise.all([
    supabase.from("ferias").select("nombre, lugar, fecha_inicio, fecha_fin").eq("id", id).maybeSingle(),
    supabase.from("feria_productos").select("id", { count: "exact", head: true }).eq("feria_id", id),
    supabase.from("promociones").select("id", { count: "exact", head: true }).eq("feria_id", id),
  ]);
  if (feriaR.error) throw new Error(`feria: ${feriaR.error.message}`);
  if (!feriaR.data) notFound();
  const f = feriaR.data;
  return (
    <div className="mt-1">
      <h1 className={tituloPagina}>{f.nombre}</h1>
      <p className="mt-1 text-[0.9375rem] text-suave">
        {rangoFechas(f.fecha_inicio, f.fecha_fin)}
        {f.lugar ? ` · ${f.lugar}` : ""}
      </p>
      <div className="mt-5">
        <TabsFeria feriaId={id} productos={prodR.count ?? 0} promos={promoR.count ?? 0} />
      </div>
    </div>
  );
}
