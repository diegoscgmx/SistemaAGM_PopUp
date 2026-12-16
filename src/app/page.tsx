import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cargarDatosCaja } from "@/lib/venta/datos";
import { Caja } from "./caja/Caja";
import { SinAcceso } from "./caja/SinAcceso";
import { SinCaja } from "./caja/SinCaja";

export default function PaginaVenta() {
  return (
    <Suspense fallback={<CargandoCaja />}>
      <ContenidoCaja />
    </Suspense>
  );
}

async function ContenidoCaja() {
  const datos = await cargarDatosCaja();
  if (datos === "sin-sesion") redirect("/login");
  if (datos === "sin-acceso") return <SinAcceso />;
  if (!datos.dia) return <SinCaja sesion={datos.sesion} />;
  return <Caja sesion={datos.sesion} tasaDolar={datos.tasaDolar} dia={datos.dia} catalogo={datos.catalogo} promociones={datos.promociones} />;
}

/** Esqueleto con la misma forma que la caja, para que nada salte al cargar. */
function CargandoCaja() {
  return (
    <div className="flex h-dvh flex-col" aria-busy="true" aria-label="Cargando la caja">
      <div className="h-16 shrink-0 bg-marca" />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex-1 p-4 md:p-6">
          <div className="h-14 rounded-2xl bg-panel" />
          <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(164px,1fr))] gap-3">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-panel" />
            ))}
          </div>
        </div>
        <div className="h-[50%] border-t border-linea bg-panel/50 lg:h-auto lg:w-[420px] lg:border-t-0 lg:border-l xl:w-[460px]" />
      </div>
    </div>
  );
}
