"use client";
import { createBrowserClient } from "@supabase/ssr";

// En el navegador, Next.js solo reemplaza process.env.NEXT_PUBLIC_* escrito literal.
export function crearClienteNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
