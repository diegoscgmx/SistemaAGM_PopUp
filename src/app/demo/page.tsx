import { notFound } from "next/navigation";
import type { ProductoCatalogo, Promocion } from "@/lib/venta/calculo";
import { Caja } from "../caja/Caja";

// Vista de la caja con DATOS DE DEMOSTRACIÓN (inventados), solo en desarrollo.
// Sirve para revisar el diseño sin tocar la base de datos: no registra ventas.
export default function PaginaDemo() {
  if (process.env.NODE_ENV === "production") notFound();

  const p = (id: string, codigo: string, nombre: string, precio: number): ProductoCatalogo => ({
    id,
    codigo,
    nombre,
    precioCentavos: precio * 100,
  });
  const catalogo = [
    p("d01", "01-0078", "Pulsera permanente oro 18k", 900),
    p("d02", "01-0079", "Pulsera permanente plata 925", 700),
    p("d03", "01-0102", "Pulsera tejida con dije de concha", 450),
    p("d04", "02-0011", "Aretes argolla mediana dorados", 450.5),
    p("d05", "02-0034", "Aretes perla de río", 520),
    p("d06", "02-0040", "Aretes trepadores con zirconia", 680),
    p("d07", "03-0005", "Cadena con inicial", 850),
    p("d08", "03-0019", "Cadena eslabón cubano", 1200),
    p("d09", "04-0002", "Anillo solitario ajustable", 300),
    p("d10", "04-0015", "Anillo de tres aros", 380),
    p("d11", "05-0007", "Brazalete rígido martillado", 990),
    p("d12", "06-0003", "Piercing hélix aro", 250),
    p("d13", "09-0001", "Bolsita de regalo", 0),
  ];
  const promociones: Promocion[] = [
    {
      id: "pr1", nombre: "2x1 pulseras", tipo: "nxm", alcance: "productos", lleva: 2, paga: 1,
      porcentaje: null, precioEspecialCentavos: null, productos: ["d01", "d02", "d03"], dias: [],
    },
    {
      id: "pr2", nombre: "10% aretes", tipo: "porcentaje", alcance: "productos", lleva: null, paga: null,
      porcentaje: 10, precioEspecialCentavos: null, productos: ["d04", "d05", "d06"], dias: [],
    },
  ];

  return (
    <Caja
      demo
      sesion={{ id: "demo", nombre: "Diego (demo)", rol: "vendedor" }}
      dia={{ id: "dia-demo", fecha: "2026-12-15", feriaId: "f", feriaNombre: "Feria Navideña (demo)", feriaLugar: "Galerías Santo Domingo" }}
      catalogo={catalogo}
      promociones={promociones}
      tasaDolar={36.62}
    />
  );
}
