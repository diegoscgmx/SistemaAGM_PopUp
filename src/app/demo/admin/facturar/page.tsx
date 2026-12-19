import { ResumenFacturar } from "../../../admin/(panel)/ferias/[id]/facturar/ResumenFacturar";
import { diasFacturarDemo, filasFacturarDemo } from "../datos";

export default function DemoFacturar() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6 print:max-w-none print:p-0">
      <ResumenFacturar dias={diasFacturarDemo} filas={filasFacturarDemo} />
    </main>
  );
}
