import { Logo } from "@/components/Logo";
import { tituloPagina } from "@/components/admin/clases";
import { ResumenVentas } from "../../../admin/(panel)/ferias/[id]/ventas/ResumenVentas";
import { diasFacturarDemo, filasFacturarDemo, feriaDemo } from "../datos";

// Imita el encabezado de la feria (logo al imprimir, título) para revisar pantalla, impresión y PDF.
export default function DemoVentas() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6 print:max-w-none print:px-[14mm] print:py-[12mm]">
      <style>{"@media print { @page { margin: 0; } }"}</style>
      <Logo className="hidden w-[150px] print:mb-6 print:block" />
      <h1 className={tituloPagina}>{feriaDemo.nombre}</h1>
      <p className="mt-1 mb-8 text-[0.9375rem] text-suave print:mb-4">15–21 dic 2026 · {feriaDemo.lugar}</p>
      <ResumenVentas feria={feriaDemo} dias={diasFacturarDemo} filas={filasFacturarDemo} />
    </main>
  );
}
