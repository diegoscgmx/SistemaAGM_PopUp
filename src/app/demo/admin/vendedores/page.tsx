import { tituloPagina } from "@/components/admin/clases";
import { Vendedores } from "../../../admin/(panel)/vendedores/Vendedores";
import { personasDemo } from "../datos";

export default function DemoVendedores() {
  return (
    <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 md:px-6">
      <h1 className={tituloPagina}>Vendedores</h1>
      <div className="mt-6">
        <Vendedores personas={personasDemo} miId="u-admin" />
      </div>
    </main>
  );
}
