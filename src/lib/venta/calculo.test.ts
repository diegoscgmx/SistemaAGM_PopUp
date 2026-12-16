// Mismos casos que supabase/tests/01_escenarios.sql: si uno de los dos lados
// cambia, el otro debe dar el mismo resultado.
import { describe, expect, it } from "vitest";
import { calcularVenta, diferenciaDeLineas, evaluarPagos, repartirPagos, type ProductoCatalogo, type Promocion } from "./calculo";
import { aCentavos, cordobasADolares, dolaresACordobas, formatoCordobas, formatoDolares } from "../dinero";

const TASA = 36.62;

const DIA = "d1";
const oro: ProductoCatalogo = { id: "a-oro", codigo: "PUL-ORO", nombre: "Pulsera oro", precioCentavos: 90000 };
const plata: ProductoCatalogo = { id: "b-plata", codigo: "PUL-PLA", nombre: "Pulsera plata", precioCentavos: 70000 };
const aretes: ProductoCatalogo = { id: "c-aretes", codigo: "ARE-01", nombre: "Aretes", precioCentavos: 45050 };
const anillo: ProductoCatalogo = { id: "d-anillo", codigo: "ANI-01", nombre: "Anillo", precioCentavos: 30000 };
const catalogo = new Map([oro, plata, aretes, anillo].map((p) => [p.id, p]));

const dosPorUno: Promocion = {
  id: "p1", nombre: "2x1 pulseras", tipo: "nxm", alcance: "productos", lleva: 2, paga: 1,
  porcentaje: null, precioEspecialCentavos: null, productos: [oro.id, plata.id], dias: [],
};
const diezAretes: Promocion = {
  id: "p2", nombre: "10% aretes", tipo: "porcentaje", alcance: "productos", lleva: null, paga: null,
  porcentaje: 10, precioEspecialCentavos: null, productos: [aretes.id], dias: [],
};
const promos = [dosPorUno, diezAretes];

describe("calcularVenta", () => {
  it("escenario 7: 2x1 mezclado + 10% aretes = 1710.90", () => {
    const v = calcularVenta(
      [{ productoId: oro.id, cantidad: 1 }, { productoId: plata.id, cantidad: 1 }, { productoId: aretes.id, cantidad: 2 }],
      catalogo, promos, DIA,
    );
    expect(v.subtotalCentavos).toBe(250100);
    expect(v.descuentoCentavos).toBe(79010);
    expect(v.totalCentavos).toBe(171090);
    // Sale gratis la más barata (plata)
    expect(v.lineas.find((l) => l.producto.id === plata.id)?.descuentoCentavos).toBe(70000);
    expect(v.lineas.find((l) => l.producto.id === oro.id)?.promocion).toBeNull();
  });

  it("escenario 9: 3 de oro con 2x1 paga 1800 y avisa que falta 1", () => {
    const v = calcularVenta([{ productoId: oro.id, cantidad: 3 }], catalogo, promos, DIA);
    expect(v.totalCentavos).toBe(180000);
    expect(v.avisos).toEqual([{ promocion: dosPorUno, faltan: 1 }]);
  });

  it("escenario 9: 2 oro + 2 plata paga 1600", () => {
    const v = calcularVenta(
      [{ productoId: oro.id, cantidad: 2 }, { productoId: plata.id, cantidad: 2 }],
      catalogo, promos, DIA,
    );
    expect(v.totalCentavos).toBe(160000);
    expect(v.avisos).toEqual([]);
  });

  it("sin promo, precio regular", () => {
    const v = calcularVenta([{ productoId: anillo.id, cantidad: 2 }], catalogo, promos, DIA);
    expect(v.totalCentavos).toBe(60000);
    expect(v.descuentoCentavos).toBe(0);
  });

  it("promo limitada a otro día no aplica", () => {
    const soloOtroDia = { ...dosPorUno, dias: ["d2"] };
    const v = calcularVenta([{ productoId: oro.id, cantidad: 2 }], catalogo, [soloOtroDia], DIA);
    expect(v.totalCentavos).toBe(180000);
  });

  it("precio especial y porcentaje con redondeo al centavo", () => {
    const especial: Promocion = { ...dosPorUno, id: "p3", tipo: "precio_especial", lleva: null, paga: null, precioEspecialCentavos: 25000, productos: [anillo.id] };
    const v1 = calcularVenta([{ productoId: anillo.id, cantidad: 3 }], catalogo, [especial], DIA);
    expect(v1.totalCentavos).toBe(75000);
    // 450.50 x 1 x 12.5% = 56.3125 -> 56.31
    const raro: Promocion = { ...diezAretes, porcentaje: 12.5 };
    const v2 = calcularVenta([{ productoId: aretes.id, cantidad: 1 }], catalogo, [raro], DIA);
    expect(v2.descuentoCentavos).toBe(5631);
  });
});

describe("evaluarPagos", () => {
  it("mitad y mitad: tarjeta + efectivo con cambio", () => {
    const e = evaluarPagos(90000, [
      { id: "1", metodo: "tarjeta", montoCentavos: 45000, ultimos4: "1234" },
      { id: "2", metodo: "efectivo", montoCentavos: 45000, recibidoCentavos: 50000 },
    ]);
    expect(e.listo).toBe(true);
    expect(e.cambioCentavos).toBe(5000);
  });

  it("detecta datos faltantes y montos que no cuadran", () => {
    const e = evaluarPagos(90000, [
      { id: "1", metodo: "tarjeta", montoCentavos: 45000, ultimos4: "12" },
      { id: "2", metodo: "transferencia", montoCentavos: 40000, referencia: "ab" },
    ]);
    expect(e.listo).toBe(false);
    expect(e.restanteCentavos).toBe(5000);
    expect(e.errores.size).toBe(2);
  });
});

describe("repartirPagos", () => {
  it("un solo método cubre el total; efectivo sin escribir es exacto", () => {
    const { pagos } = repartirPagos(99000, [{ id: "1", metodo: "efectivo", montoCentavos: 0 }], TASA);
    expect(pagos[0].montoCentavos).toBe(99000);
    expect(evaluarPagos(99000, pagos).listo).toBe(true);
  });

  it("efectivo con billete grande: cubre el total y da cambio", () => {
    const { pagos } = repartirPagos(99000, [{ id: "1", metodo: "efectivo", montoCentavos: 0, recibidoCentavos: 100000 }], TASA);
    const e = evaluarPagos(99000, pagos);
    expect(pagos[0].montoCentavos).toBe(99000);
    expect(e.cambioCentavos).toBe(1000);
    expect(e.listo).toBe(true);
  });

  it("efectivo parcial y la tarjeta toma lo que falta", () => {
    const { pagos, aCubrirCentavos } = repartirPagos(99000, [
      { id: "1", metodo: "efectivo", montoCentavos: 0, recibidoCentavos: 50000 },
      { id: "2", metodo: "tarjeta", montoCentavos: 0, ultimos4: "4821" },
    ], TASA);
    expect(pagos.map((p) => p.montoCentavos)).toEqual([50000, 49000]);
    expect(aCubrirCentavos).toEqual([99000, 49000]);
    expect(evaluarPagos(99000, pagos).listo).toBe(true);
  });

  it("tarjeta con monto escrito y efectivo al final con cambio", () => {
    const { pagos } = repartirPagos(99000, [
      { id: "1", metodo: "tarjeta", montoCentavos: 60000, ultimos4: "4821" },
      { id: "2", metodo: "efectivo", montoCentavos: 0, recibidoCentavos: 50000 },
    ], TASA);
    const e = evaluarPagos(99000, pagos);
    expect(pagos.map((p) => p.montoCentavos)).toEqual([60000, 39000]);
    expect(e.cambioCentavos).toBe(11000);
    expect(e.listo).toBe(true);
  });

  it("dólares: US$30 por C$990 da C$108.60 de cambio en córdobas", () => {
    const { pagos } = repartirPagos(99000, [{ id: "1", metodo: "dolares", montoCentavos: 0, dolaresCentavos: 3000 }], TASA);
    const e = evaluarPagos(99000, pagos);
    expect(pagos[0].equivalenteCentavos).toBe(109860);
    expect(pagos[0].montoCentavos).toBe(99000);
    expect(e.cambioCentavos).toBe(10860);
    expect(e.listo).toBe(true);
  });

  it("dólares que no alcanzan dejan el resto para otro método", () => {
    const { pagos } = repartirPagos(99000, [
      { id: "1", metodo: "dolares", montoCentavos: 0, dolaresCentavos: 2000 },
      { id: "2", metodo: "efectivo", montoCentavos: 0, recibidoCentavos: 30000 },
    ], TASA);
    const e = evaluarPagos(99000, pagos);
    expect(pagos.map((p) => p.montoCentavos)).toEqual([73240, 25760]);
    expect(e.cambioCentavos).toBe(4240);
    expect(e.listo).toBe(true);
  });

  it("dólares sin monto escrito no deja registrar", () => {
    const { pagos } = repartirPagos(99000, [{ id: "1", metodo: "dolares", montoCentavos: 0 }], TASA);
    expect(evaluarPagos(99000, pagos).listo).toBe(false);
  });
});

describe("dinero", () => {
  it("formatea y convierte sin decimales flotantes", () => {
    expect(formatoCordobas(171090)).toBe("C$1,710.90");
    expect(formatoCordobas(90000)).toBe("C$900.00");
    expect(formatoCordobas(90000, { corto: true })).toBe("C$900");
    expect(aCentavos("1,500")).toBe(150000);
    expect(aCentavos("950.5")).toBe(95050);
    expect(aCentavos("0.1")).toBe(10);
    expect(aCentavos("abc")).toBeNull();
    expect(dolaresACordobas(2000, TASA)).toBe(73240);
    expect(dolaresACordobas(1, TASA)).toBe(37); // 36.62 centavos -> 37, como round() en Postgres
    expect(cordobasADolares(171090, TASA)).toBe(4672);
    expect(formatoDolares(4672)).toBe("US$46.72");
    expect(formatoDolares(2000, { corto: true })).toBe("US$20");
  });
});

describe("diferenciaDeLineas (reintento tras un corte de señal)", () => {
  const l = (productoId: string, cantidad: number) => ({ productoId, cantidad });

  it("si se guardó lo mismo, no queda nada pendiente", () => {
    expect(diferenciaDeLineas([l("a", 2)], [l("a", 2)])).toEqual({ sinRegistrar: [], guardadoDeMas: false });
  });

  it("deja pendiente lo agregado después", () => {
    expect(diferenciaDeLineas([l("a", 2), l("b", 1)], [l("a", 1)])).toEqual({
      sinRegistrar: [l("a", 1), l("b", 1)],
      guardadoDeMas: false,
    });
  });

  it("avisa si la venta guardada tiene algo que ya se quitó", () => {
    expect(diferenciaDeLineas([l("b", 1)], [l("a", 1)])).toEqual({ sinRegistrar: [l("b", 1)], guardadoDeMas: true });
  });
});
