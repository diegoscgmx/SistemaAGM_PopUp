import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { NavPanel } from "../../admin/(panel)/NavPanel";

// Cabecera del panel para las páginas de demostración (sin sesión ni base de datos).
export default function LayoutDemoAdmin({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-20 bg-marca text-tinta print:hidden">
        <div className="mx-auto flex h-16 max-w-[1366px] items-center gap-3 px-4 md:px-6">
          <Logo blanco className="w-[108px]" />
          <span className="etiqueta shrink-0 rounded-full bg-tinta/10 px-2.5 py-1">Admin</span>
          <NavPanel className="ml-3 hidden lg:block" />
          <span className="ml-auto rounded-full bg-tinta/10 px-3 py-1 text-[0.8125rem] font-medium">Demostración</span>
        </div>
        <div className="overflow-x-auto border-t border-tinta/10 px-3 py-1.5 lg:hidden">
          <NavPanel />
        </div>
      </header>
      <Suspense fallback={null}>{children}</Suspense>
    </div>
  );
}

