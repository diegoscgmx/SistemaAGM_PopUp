import { describe, expect, it } from "vitest";
import { leerFilasCatalogo } from "./excelCatalogo";

describe("leerFilasCatalogo", () => {
  it("lee la plantilla: títulos en la fila 1, números como números", () => {
    const filas = leerFilasCatalogo([
      ["Código", "Nombre", "Precio"],
      ["01-0078", "Pulsera permanente oro 18k", 950],
      ["02-0011", "  Aretes   argolla ", 450.5],
    ]);
    expect(filas).toEqual([
      { linea: 2, codigo: "01-0078", nombre: "Pulsera permanente oro 18k", precio: 95000, error: null },
      { linea: 3, codigo: "02-0011", nombre: "Aretes argolla", precio: 45050, error: null },
    ]);
  });

  it("acepta columnas en otro orden, filas vacías y precios escritos como texto", () => {
    const filas = leerFilasCatalogo([
      ["Inventario de feria"],
      [],
      ["Precio (C$)", "codigo", "Descripción"],
      ["C$1,250.00", "ab-1", "Cadena"],
      [null, null, null],
      ["300", 1078, "Anillo"],
    ]);
    expect(filas.map((f) => [f.linea, f.codigo, f.nombre, f.precio, f.error])).toEqual([
      [4, "AB-1", "Cadena", 125000, null],
      [6, "1078", "Anillo", 30000, null],
    ]);
  });

  it("marca los errores con la fila de Excel", () => {
    const filas = leerFilasCatalogo([
      ["Código", "Nombre", "Precio"],
      ["01-0078", "Pulsera", 900],
      ["01-0078", "Pulsera otra vez", 900],
      ["", "Sin código", 100],
      ["03 05", "Con espacio", 100],
      ["04-1", "X", 100],
      ["05-1", "Regalía", 0],
      ["06-1", "Precio raro", "mil"],
      [new Date(2026, 0, 78), "Fecha", 100],
      ["07-1", "Negativo", -5],
    ]);
    expect(filas.map((f) => [f.linea, f.error])).toEqual([
      [2, null],
      [3, "Código repetido (fila 2)"],
      [4, "Código vacío o con espacios"],
      [5, "Código vacío o con espacios"],
      [6, "Falta el nombre"],
      [7, null],
      [8, "Precio no válido (para una regalía, escribe 0)"],
      [9, "Excel convirtió el código en fecha: ponle formato de texto"],
      [10, "Precio no válido (para una regalía, escribe 0)"],
    ]);
  });

  it("precio 0 es una regalía válida", () => {
    expect(leerFilasCatalogo([["Código", "Nombre", "Precio"], ["REG-1", "Bolsita", 0], ["REG-2", "Llavero", "0"]]).map((f) => [f.precio, f.error])).toEqual([
      [0, null],
      [0, null],
    ]);
  });

  it("sin títulos usa el orden Código, Nombre, Precio", () => {
    expect(leerFilasCatalogo([["A-1", "Uno", 10]])[0]).toMatchObject({ linea: 1, codigo: "A-1", precio: 1000, error: null });
  });
});
