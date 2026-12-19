import { describe, expect, it } from "vitest";
import { armarFactura, montoPlano, textoParaCopiar, type FilaFacturaDia } from "./facturar";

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

describe("textoParaCopiar", () => {
  const f = armarFactura(filas, new Set(["d1"]));

  it("con descuento por línea", () => {
    expect(textoParaCopiar(f, "por_linea").split("\n")).toEqual([
      "Código\tDescripción\tCantidad\tPrecio\tDescuento\tTotal",
      "01-0078\tProducto 01-0078\t2\t900.00\t900.00\t900.00",
      "02-0011\tProducto 02-0011\t1\t450.50\t0.00\t450.50",
      "\tTOTAL\t3\t\t900.00\t1350.50",
    ]);
  });

  it("con el descuento en una línea al final", () => {
    expect(textoParaCopiar(f, "al_final").split("\n").slice(-3)).toEqual([
      "\tSubtotal\t3\t\t2250.50",
      "\tDescuento por promociones\t\t\t-900.00",
      "\tTOTAL\t\t\t1350.50",
    ]);
  });
});

it("montoPlano", () => {
  expect(montoPlano(5)).toBe("0.05");
  expect(montoPlano(123456)).toBe("1234.56");
  expect(montoPlano(-90000)).toBe("-900.00");
});
