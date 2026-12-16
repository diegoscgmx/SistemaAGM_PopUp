import { Logo } from "@/components/Logo";

/**
 * Mitad turquesa de las pantallas de acceso (caja y administración). El rótulo
 * de abajo es lo único que cambia: dice a quién es la puerta.
 */
export function PanelMarca({ rotulo }: { rotulo: string }) {
  return (
    <section className="relative flex flex-col items-center justify-center gap-2 overflow-hidden bg-marca px-8 py-8 text-tinta md:gap-3 md:py-0">
      <Logo blanco className="w-[min(64%,280px)] md:w-[min(78%,420px)]" />
      <p className="text-base font-medium tracking-[0.08em] text-tinta md:text-lg">handmade jewelry</p>
      <p className="etiqueta mt-4 rounded-full bg-tinta/10 px-4 py-2 text-tinta md:absolute md:bottom-10 md:mt-0">
        {rotulo}
      </p>
    </section>
  );
}
