import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PanelMarca } from "@/components/PanelMarca";
import { obtenerAdmin } from "@/lib/admin/sesion";
import { NuevaContrasena } from "./NuevaContrasena";

export const metadata = { title: "Contraseña nueva · AguaMarina" };

export default function PaginaNuevaContrasena() {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1">
      <PanelMarca rotulo="Administración" />
      <section className="flex items-center justify-center px-6 py-10 md:px-12">
        <div className="w-full max-w-[400px]">
          <Suspense fallback={<div className="h-[440px]" aria-busy="true" />}>
            <Contenido />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

async function Contenido() {
  // Se llega con la sesión que abre el enlace del correo (ver app/auth/confirmar).
  const admin = await obtenerAdmin();
  if (admin === "sin-sesion") redirect("/admin/login?enlace=vencido");
  if (admin === "no-admin") redirect("/");
  return <NuevaContrasena nombre={admin.nombre} correo={admin.correo} />;
}
