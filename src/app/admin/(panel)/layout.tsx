import { LogOut } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { obtenerAdmin } from "@/lib/admin/sesion";
import { salirDeAdmin } from "../acciones";
import { NavPanel } from "./NavPanel";

export default function LayoutPanel({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-20 bg-marca text-tinta print:hidden">
        <div className="mx-auto flex h-16 max-w-[1366px] items-center gap-3 px-4 md:px-6">
          <Link href="/admin" className="shrink-0 rounded-lg" aria-label="Inicio del panel">
            <Logo blanco className="w-[108px]" />
          </Link>
          <span className="etiqueta shrink-0 rounded-full bg-tinta/10 px-2.5 py-1">Admin</span>
          <NavPanel className="ml-3 hidden lg:block" />
          <div className="ml-auto flex items-center gap-1">
            <Suspense fallback={null}>
              <NombreAdmin />
            </Suspense>
            <Link
              href="/"
              className="presionable hidden h-12 items-center rounded-xl px-3 text-[0.9375rem] font-medium hover:bg-tinta/10 lg:inline-flex"
            >
              Ir a la caja
            </Link>
            <form action={salirDeAdmin}>
              <button
                type="submit"
                className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-3 text-[0.9375rem] font-medium hover:bg-tinta/10"
              >
                <LogOut className="size-[18px]" aria-hidden />
                Salir
              </button>
            </form>
          </div>
        </div>
        {/* En el celular las pestañas van en su propia fila, deslizables. */}
        <div className="overflow-x-auto border-t border-tinta/10 px-3 py-1.5 lg:hidden">
          <NavPanel />
        </div>
      </header>
      {children}
    </div>
  );
}

async function NombreAdmin() {
  const admin = await obtenerAdmin();
  if (admin === "sin-sesion") redirect("/admin/login");
  if (admin === "no-admin") redirect("/");
  return <span className="hidden px-2 text-[0.9375rem] font-medium xl:inline">{admin.nombre}</span>;
}
