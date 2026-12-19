import { EditorCatalogo } from "../../../admin/(panel)/ferias/[id]/catalogo/EditorCatalogo";
import { feriaDemo, productosDemo } from "../datos";

export default function DemoCatalogo() {
  return (
    <main className="mx-auto max-w-[1366px] px-4 pt-6 pb-16 md:px-6">
      <EditorCatalogo feriaId={feriaDemo.id} productos={productosDemo} origenes={[{ id: "x", nombre: "Feria de Verano", fechaInicio: "2026-07-01", fechaFin: "2026-07-05" }]} />
    </main>
  );
}
