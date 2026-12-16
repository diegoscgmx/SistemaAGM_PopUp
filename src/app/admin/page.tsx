import { LogOut, Store } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { obtenerAdmin } from "@/lib/admin/sesion";
import { salirDeAdmin } from "./acciones";

export const metadata = { title: "Administración · AguaMarina" };

export default function PaginaAdmin() {
  return (
    <Suspense fallback={<div className="h-16 bg-marca" aria-busy="true" />}>
      <Inicio />
    </Suspense>
  );
}

// Inicio provisional: el panel (ferias, caja, ventas, vendedores) se arma en las siguientes partes.
async function Inicio() {
  const admin = await obtenerAdmin();
  if (admin === "sin-sesion") redirect("/admin/login");
  if (admin === "no-admin") redirect("/");

  return (
    <div className="min-h-dvh">
      <header className="flex h-16 items-center gap-4 bg-marca px-4 text-tinta md:px-6">
        <Logo blanco className="w-[118px]" />
        <span className="etiqueta rounded-full bg-tinta/10 px-2.5 py-1">Admin</span>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-[0.9375rem] font-medium sm:inline">{admin.nombre}</span>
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
      </header>

      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-[1.75rem] leading-tight font-semibold text-texto">Hola, {admin.nombre.split(" ")[0]}</h1>
        <p className="mt-2 text-base leading-relaxed text-suave">
          Ya tienes acceso de administración. El panel para manejar ferias, caja, ventas y vendedores está en
          construcción.
        </p>
        <Link
          href="/"
          className="presionable mt-8 inline-flex h-14 items-center gap-2 rounded-xl border border-linea px-5 text-[1.0625rem] font-semibold text-marca-700 hover:border-marca hover:bg-marca-50"
        >
          <Store className="size-5" aria-hidden />
          Ir a la caja
        </Link>
      </main>
    </div>
  );
}
