import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Sin nonces a propósito: Cache Components prerenderiza las páginas y un nonce
// obligaría a generarlas enteras en cada visita.
const enDesarrollo = process.env.NODE_ENV === "development";
const urlSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabase = urlSupabase ? new URL(urlSupabase).origin : "https://*.supabase.co";

const politica = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${enDesarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${supabase} ${supabase.replace(/^http/, "ws")}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const cabecerasSeguridad = [
  { key: "Content-Security-Policy", value: politica },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

// En desarrollo la tablet abre la caja con la IP de esta PC (http://192.168.x.x:3000).
// Next bloquea por defecto los recursos de desarrollo pedidos desde otro host que
// no sea localhost: la página se ve, pero React nunca arranca y ningún botón responde.
// Se permiten solo las IP de esta misma PC en la red local.
function ipsDeEstaPc() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => i!.address);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: enDesarrollo ? ipsDeEstaPc() : [],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: cabecerasSeguridad }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
