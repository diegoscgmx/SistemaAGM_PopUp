import { EditorPromociones } from "../../../admin/(panel)/ferias/[id]/promociones/EditorPromociones";
import { diasDemo, feriaDemo, productosDemo, promocionesDemo } from "../datos";

export default function DemoPromociones() {
  return (
    <main className="mx-auto max-w-[1366px] px-4 pt-6 pb-16 md:px-6">
      <EditorPromociones feriaId={feriaDemo.id} promociones={promocionesDemo} productos={productosDemo} dias={diasDemo} origenes={[]} />
    </main>
  );
}
