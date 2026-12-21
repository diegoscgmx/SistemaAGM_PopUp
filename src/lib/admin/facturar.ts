import { formatoCordobas } from "../dinero";
import { compararCodigos } from "../texto";

// Resumen de ventas para facturar en PCGROUP. Al terminar la feria se hace UNA factura
// con todo lo vendido: una línea por producto (y por precio, si cambió a mitad
// de feria). Las ventas anuladas ya vienen fuera (v_facturacion_dia).

/** Una fila de v_facturacion_dia: un producto a un precio, en un día. */
export interface FilaFacturaDia {
  diaId: string;
  codigo: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  descuento: number;
  total: number;
}

export interface LineaFactura {
  codigo: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  /** precio × cantidad, antes de promociones */
  importe: number;
  descuento: number;
  total: number;
}

export interface Factura {
  lineas: LineaFactura[];
  piezas: number;
  importe: number;
  descuento: number;
  total: number;
}

/** Junta las filas de los días elegidos, ordenadas por código. */
export function armarFactura(filas: FilaFacturaDia[], dias: ReadonlySet<string>): Factura {
  const porClave = new Map<string, LineaFactura>();
  for (const f of filas) {
    if (!dias.has(f.diaId)) continue;
    const clave = `${f.codigo}|${f.precioUnitario}`;
    const l = porClave.get(clave) ?? {
      codigo: f.codigo,
      nombre: f.nombre,
      precioUnitario: f.precioUnitario,
      cantidad: 0,
      importe: 0,
      descuento: 0,
      total: 0,
    };
    l.cantidad += f.cantidad;
    l.importe += f.precioUnitario * f.cantidad;
    l.descuento += f.descuento;
    l.total += f.total;
    porClave.set(clave, l);
  }
  const lineas = [...porClave.values()].sort(
    (a, b) => compararCodigos(a.codigo, b.codigo) || a.precioUnitario - b.precioUnitario,
  );
  const suma = (k: "cantidad" | "importe" | "descuento" | "total") => lineas.reduce((s, l) => s + l[k], 0);
  return { lineas, piezas: suma("cantidad"), importe: suma("importe"), descuento: suma("descuento"), total: suma("total") };
}

/** Las promociones, en cada línea (columna Descuento) o en una sola línea al final. */
export type ModoDescuento = "por_linea" | "al_final";

/** El signo menos tipográfico no existe en las fuentes básicas del PDF. */
const monto = (centavos: number) => formatoCordobas(centavos).replace("−", "-");

/** La tabla en texto (encabezado, filas y pie), igual en pantalla y en el PDF. */
export function tablaFactura(f: Factura, modo: ModoDescuento): { encabezado: string[]; filas: string[][]; pie: string[][] } {
  if (modo === "por_linea") {
    return {
      encabezado: ["Código", "Descripción", "Cant.", "Precio", "Descuento", "Total"],
      filas: f.lineas.map((l) => [l.codigo, l.nombre, String(l.cantidad), monto(l.precioUnitario), l.descuento ? monto(-l.descuento) : "—", monto(l.total)]),
      pie: [["", "Total", String(f.piezas), "", f.descuento ? monto(-f.descuento) : "", monto(f.total)]],
    };
  }
  return {
    encabezado: ["Código", "Descripción", "Cant.", "Precio", "Importe"],
    filas: f.lineas.map((l) => [l.codigo, l.nombre, String(l.cantidad), monto(l.precioUnitario), monto(l.importe)]),
    pie: [
      ["", "Subtotal", String(f.piezas), "", monto(f.importe)],
      ...(f.descuento ? [["", "Descuento por promociones", "", "", monto(-f.descuento)]] : []),
      ["", "Total", "", "", monto(f.total)],
    ],
  };
}
