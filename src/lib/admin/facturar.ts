// Resumen para facturar en PCGROUP. Al terminar la feria se hace UNA factura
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
    (a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }) || a.precioUnitario - b.precioUnitario,
  );
  const suma = (k: "cantidad" | "importe" | "descuento" | "total") => lineas.reduce((s, l) => s + l[k], 0);
  return { lineas, piezas: suma("cantidad"), importe: suma("importe"), descuento: suma("descuento"), total: suma("total") };
}

/** Las promociones, en cada línea (columna Descuento) o en una sola línea al final. */
export type ModoDescuento = "por_linea" | "al_final";

/** 1234.5 → "1234.50": sin C$ ni comas, para pegar en Excel o en PCGROUP. */
export function montoPlano(centavos: number): string {
  const signo = centavos < 0 ? "-" : "";
  const abs = Math.abs(centavos);
  return `${signo}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Texto separado por tabuladores: al pegarlo en Excel cae cada dato en su celda. */
export function textoParaCopiar(f: Factura, modo: ModoDescuento): string {
  const filas: string[][] = [];
  if (modo === "por_linea") {
    filas.push(["Código", "Descripción", "Cantidad", "Precio", "Descuento", "Total"]);
    for (const l of f.lineas) {
      filas.push([l.codigo, l.nombre, String(l.cantidad), montoPlano(l.precioUnitario), montoPlano(l.descuento), montoPlano(l.total)]);
    }
    filas.push(["", "TOTAL", String(f.piezas), "", montoPlano(f.descuento), montoPlano(f.total)]);
  } else {
    filas.push(["Código", "Descripción", "Cantidad", "Precio", "Importe"]);
    for (const l of f.lineas) {
      filas.push([l.codigo, l.nombre, String(l.cantidad), montoPlano(l.precioUnitario), montoPlano(l.importe)]);
    }
    filas.push(["", "Subtotal", String(f.piezas), "", montoPlano(f.importe)]);
    if (f.descuento) filas.push(["", "Descuento por promociones", "", "", montoPlano(-f.descuento)]);
    filas.push(["", "TOTAL", "", "", montoPlano(f.total)]);
  }
  // Un tabulador o salto dentro de un nombre partiría la fila.
  return filas.map((c) => c.map((x) => x.replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");
}
