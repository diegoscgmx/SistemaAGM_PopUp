import { describe, expect, it } from "vitest";
import { armarFactura, tablaFactura, type FilaFacturaDia } from "./facturar";

const fila = (diaId: string, codigo: string, precio: number, cantidad: number, descuento = 0): FilaFacturaDia => ({
  diaId,
  codigo,
  nombre: `Producto ${codigo}`,
  precioUnitario: precio,
  cantidad,
  descuento,
  total: precio * cantidad - descuento,
});

const filas = [
  fila("d1", "01-0078", 90000, 2, 90000), // 2x1
  fila("d2", "01-0078", 90000, 1),
  fila("d1", "02-0011", 45050, 1),
  fila("d2", "01-0010", 30000, 3),
  fila("d2", "01-0078", 95000, 1), // el precio cambió el segundo día
];

describe("armarFactura", () => {
  it("junta los días elegidos por código y precio, ordenado por código", () => {
    const f = armarFactura(filas, new Set(["d1", "d2"]));
    expect(f.lineas.map((l) => [l.codigo, l.precioUnitario, l.cantidad])).toEqual([
      ["01-0010", 30000, 3],
      ["01-0078", 90000, 3],
      ["01-0078", 95000, 1],
      ["02-0011", 45050, 1],
    ]);
    expect(f.piezas).toBe(8);
    expect(f.descuento).toBe(90000);
    expect(f.importe - f.descuento).toBe(f.total);
  });

  it("deja fuera los días no elegidos", () => {
    const f = armarFactura(filas, new Set(["d1"]));
    expect(f.lineas).toHaveLength(2);
    expect(f.total).toBe(90000 + 45050);
  });
});

describe("tablaFactura", () => {
  const f = armarFactura(filas, new Set(["d1"]));

  it("con descuento por línea", () => {
    const t = tablaFactura(f, "por_linea");
    expect(t.encabezado).toEqual(["Código", "Descripción", "Cant.", "Precio", "Descuento", "Total"]);
    expect(t.filas).toEqual([
      ["01-0078", "Producto 01-0078", "2", "C$900.00", "-C$900.00", "C$900.00"],
      ["02-0011", "Producto 02-0011", "1", "C$450.50", "—", "C$450.50"],
    ]);
    expect(t.pie).toEqual([["", "Total", "3", "", "-C$900.00", "C$1,350.50"]]);
  });

  it("con el descuento en una línea al final", () => {
    expect(tablaFactura(f, "al_final").pie).toEqual([
      ["", "Subtotal", "3", "", "C$2,250.50"],
      ["", "Descuento por promociones", "", "", "-C$900.00"],
      ["", "Total", "", "", "C$1,350.50"],
    ]);
  });
});
