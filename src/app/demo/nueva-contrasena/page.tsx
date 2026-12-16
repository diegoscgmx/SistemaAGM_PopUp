import { notFound } from "next/navigation";
import { PanelMarca } from "@/components/PanelMarca";
import { NuevaContrasena } from "../../admin/nueva-contrasena/NuevaContrasena";

// "Crear contraseña nueva" con una admin INVENTADA, solo en desarrollo, para revisar el diseño.
// Guardar aquí llama al servidor real y fallará sin la sesión del enlace: es solo para mirar.
export default function DemoNuevaContrasena() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1">
      <PanelMarca rotulo="Administración" />
      <section className="flex items-center justify-center px-6 py-10 md:px-12">
        <div className="w-full max-w-[400px]">
          <NuevaContrasena nombre="María Pérez" correo="admin@ejemplo.com" />
        </div>
      </section>
    </main>
  );
}
