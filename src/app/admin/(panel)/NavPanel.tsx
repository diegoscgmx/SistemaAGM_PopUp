"use client";
import { CalendarDays, Settings, Store, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const SECCIONES = [
  { href: "/admin", texto: "Hoy", Icono: Store, activa: (r: string) => r === "/admin" },
  { href: "/admin/ferias", texto: "Ferias", Icono: CalendarDays, activa: (r: string) => r.startsWith("/admin/ferias") || r.startsWith("/admin/dias") },
  { href: "/admin/vendedores", texto: "Vendedores", Icono: Users, activa: (r: string) => r.startsWith("/admin/vendedores") },
  { href: "/admin/ajustes", texto: "Ajustes", Icono: Settings, activa: (r: string) => r.startsWith("/admin/ajustes") },
];

/** Pestañas del panel. En la barra turquesa: activa en blanco con texto tinta, el resto en tinta. */
export function NavPanel({ className = "" }: { className?: string }) {
  // La ruta solo existe al pedir la página: mientras llega, las pestañas sin marcar.
  return (
    <Suspense fallback={<Pestanas ruta="" className={className} />}>
      <PestanasConRuta className={className} />
    </Suspense>
  );
}

function PestanasConRuta({ className }: { className: string }) {
  return <Pestanas ruta={usePathname()} className={className} />;
}

function Pestanas({ ruta, className }: { ruta: string; className: string }) {
  return (
    <nav aria-label="Secciones del panel" className={className}>
      <ul className="flex gap-1">
        {SECCIONES.map(({ href, texto, Icono, activa }) => {
          const actual = activa(ruta);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={actual ? "page" : undefined}
                className={`presionable inline-flex h-11 items-center gap-2 rounded-xl px-3.5 text-[0.9375rem] whitespace-nowrap ${
                  actual ? "bg-white font-semibold text-tinta" : "font-medium text-tinta/85 hover:bg-tinta/10 hover:text-tinta"
                }`}
              >
                <Icono className="size-[18px]" strokeWidth={actual ? 2.25 : 1.75} aria-hidden />
                {texto}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
