// Crea datos de PRUEBA en Supabase para probar la caja de punta a punta:
// una "Feria de prueba" de hoy a mañana, su catálogo (códigos PRUEBA-xx),
// dos promociones, la caja de hoy abierta y dos vendedores de prueba.
//
//   node --env-file=.env.local scripts/datos-prueba.mjs
//
// Ojo: las ventas que se hagan en esta feria quedan guardadas para siempre
// (solo se pueden anular). Antes de la primera feria real, la admin debe
// cerrar el día de prueba, porque solo puede haber una caja abierta.
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secreta } = process.env;
if (!url || !secreta) throw new Error("Faltan variables en .env.local");
const sb = createClient(url, secreta, { auth: { persistSession: false, autoRefreshToken: false } });

const NOMBRE_FERIA = "Feria de prueba";
const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Managua" });
const manana = new Date(Date.now() + 864e5).toLocaleDateString("en-CA", { timeZone: "America/Managua" });

function ok({ data, error }, que) {
  if (error) throw new Error(`${que}: ${error.message}`);
  return data;
}

const existente = ok(await sb.from("ferias").select("id").eq("nombre", NOMBRE_FERIA).maybeSingle(), "buscar feria");
if (existente) {
  console.log("La Feria de prueba ya existe; no se crea de nuevo.");
  process.exit(0);
}

const feria = ok(
  await sb
    .from("ferias")
    .insert({ nombre: NOMBRE_FERIA, lugar: "Solo para pruebas", fecha_inicio: hoy, fecha_fin: manana })
    .select("id")
    .single(),
  "crear feria",
);

const productos = [
  ["PRUEBA-01", "Pulsera permanente oro 18k (prueba)", 900],
  ["PRUEBA-02", "Pulsera permanente plata 925 (prueba)", 700],
  ["PRUEBA-03", "Pulsera tejida con dije de concha (prueba)", 450],
  ["PRUEBA-04", "Aretes argolla mediana dorados (prueba)", 450.5],
  ["PRUEBA-05", "Aretes perla de río (prueba)", 520],
  ["PRUEBA-06", "Cadena con inicial (prueba)", 850],
  ["PRUEBA-07", "Anillo solitario ajustable (prueba)", 300],
  ["PRUEBA-08", "Brazalete rígido martillado (prueba)", 990],
];
const maestro = ok(
  await sb
    .from("productos")
    .upsert(productos.map(([codigo, nombre]) => ({ codigo, nombre })), { onConflict: "codigo" })
    .select("id, codigo"),
  "crear productos",
);
const idDe = new Map(maestro.map((p) => [p.codigo, p.id]));
const catalogo = ok(
  await sb
    .from("feria_productos")
    .insert(productos.map(([codigo, , precio]) => ({
      feria_id: feria.id,
      producto_id: idDe.get(codigo),
      precio_centavos: Math.round(precio * 100),
    })))
    .select("id, producto_id"),
  "crear catálogo",
);
const fpDe = (codigo) => catalogo.find((c) => c.producto_id === idDe.get(codigo)).id;

const dosPorUno = ok(
  await sb.from("promociones").insert({ feria_id: feria.id, nombre: "2x1 pulseras", tipo: "nxm", lleva: 2, paga: 1 }).select("id").single(),
  "crear 2x1",
);
ok(
  await sb.from("promocion_productos").insert(
    ["PRUEBA-01", "PRUEBA-02", "PRUEBA-03"].map((c) => ({ promocion_id: dosPorUno.id, feria_producto_id: fpDe(c), feria_id: feria.id })),
  ),
  "productos del 2x1",
);
const diez = ok(
  await sb.from("promociones").insert({ feria_id: feria.id, nombre: "10% aretes", tipo: "porcentaje", porcentaje: 10 }).select("id").single(),
  "crear 10%",
);
ok(
  await sb.from("promocion_productos").insert(
    ["PRUEBA-04", "PRUEBA-05"].map((c) => ({ promocion_id: diez.id, feria_producto_id: fpDe(c), feria_id: feria.id })),
  ),
  "productos del 10%",
);

// Abrir la caja de hoy (equivale a abrir_dia con fondo de C$3,500).
const dia = ok(await sb.from("feria_dias").select("id").eq("feria_id", feria.id).eq("fecha", hoy).single(), "día de hoy");
ok(
  await sb.from("feria_dias").update({ estado: "abierto", abierto_en: new Date().toISOString(), fondo_caja_centavos: 350000 }).eq("id", dia.id),
  "abrir caja",
);

// Vendedores de prueba (usa el mismo script que el alta normal).
for (const [nombre, pin] of [["Vendedor Prueba Uno", "111111"], ["Vendedor Prueba Dos", "222222"]]) {
  execFileSync(process.execPath, ["--env-file=.env.local", "scripts/usuarios.mjs", "vendedor", nombre, pin], { stdio: "inherit" });
}

console.log(`✓ Feria de prueba lista (${hoy} a ${manana}), caja de hoy abierta.`);
