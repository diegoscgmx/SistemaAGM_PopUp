import { connection } from "next/server";
import { Suspense } from "react";
import { crearClienteAdmin } from "@/lib/supabase/servidor";
import { LoginCaja, type Vendedor } from "./LoginCaja";

export const metadata = { title: "Entrar · AguaMarina" };

async function cargarVendedores(): Promise<{ vendedores: Vendedor[]; error: string | null }> {
  try {
    const { data, error } = await crearClienteAdmin()
      .from("perfiles")
      .select("id, nombre")
      .eq("rol", "vendedor")
      .eq("activo", true)
      .order("nombre");
    if (error) {
      console.error("cargarVendedores", error);
      return { vendedores: [], error: "No pudimos cargar la lista de vendedores. Revisa la conexión y recarga la página." };
    }
    return { vendedores: data, error: null };
  } catch (e) {
    // El detalle técnico va al registro del servidor, no a la pantalla del vendedor.
    console.error("cargarVendedores", e);
    return { vendedores: [], error: "La caja no está configurada. Avisa a la administradora." };
  }
}

export default function PaginaLogin() {
  return (
    <Suspense fallback={<div className="min-h-dvh md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"><div className="h-48 bg-marca md:h-auto" /></div>}>
      <ContenidoLogin />
    </Suspense>
  );
}

async function ContenidoLogin() {
  // Siempre en vivo: la lista de vendedores cambia cuando la admin los activa o desactiva.
  await connection();
  const { vendedores, error } = await cargarVendedores();
  return <LoginCaja vendedores={vendedores} errorCarga={error} />;
}
