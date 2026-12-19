import { describe, expect, it } from "vitest";
import { leerPegado } from "./pegado";

describe("leerPegado (catálogo desde Excel)", () => {
  it("lee columnas tabuladas y salta el encabezado", () => {
    const filas = leerPegado("Código\tNombre\tPrecio\n01-0078\tPulsera oro\t900\n01-0079\tPulsera plata\tC$1,250.50\t\n");
    expect(filas).toEqual([
      { linea: 2, codigo: "01-0078", nombre: "Pulsera oro", precio: 90000, error: null },
      { linea: 3, codigo: "01-0079", nombre: "Pulsera plata", precio: 125050, error: null },
    ]);
  });

  it("acepta punto y coma y pasa el código a mayúsculas", () => {
    expect(leerPegado("ab-1;Anillo;300")[0]).toMatchObject({ codigo: "AB-1", precio: 30000, error: null });
  });

  it("marca precio inválido, nombre faltante y códigos repetidos", () => {
    const filas = leerPegado("A1\tAnillo\tcaro\nA2\t\t100\nA3\tAretes\t200\nA3\tAretes 2\t250");
    expect(filas.map((f) => f.error)).toEqual(["Precio no válido", "Falta el nombre", null, "Código repetido (fila 3)"]);
  });
});
