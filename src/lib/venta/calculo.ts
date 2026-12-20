// Cálculo de una venta en la tablet. Es la MISMA lógica que la función
// `registrar_venta` de la base de datos (supabase/migrations/...esquema_inicial.sql,
// sección 9.1). El servidor recalcula todo y rechaza la venta si su total no
// coincide con el de la tablet, así que cualquier cambio aquí debe hacerse
// también allá, con un caso de prueba en ambos lados.

export type TipoPromocion = "nxm" | "porcentaje" | "precio_especial";

export interface ProductoCatalogo {
  /** id de feria_productos (lo que se envía a registrar_venta) */
  id: string;
  codigo: string;
  nombre: string;
  precioCentavos: number;
}

export interface Promocion {
  id: string;
  nombre: string;
  tipo: TipoPromocion;
  alcance: "productos" | "todo_catalogo";
  lleva: number | null;
  paga: number | null;
  porcentaje: number | null;
  precioEspecialCentavos: number | null;
  /** ids de feria_productos a los que aplica (si alcance = productos) */
  productos: string[];
  /** ids de feria_dias en que aplica; vacío = todos los días */
  dias: string[];
}

export interface LineaCarrito {
  productoId: string;
  cantidad: number;
}

export interface LineaCalculada {
  producto: ProductoCatalogo;
  cantidad: number;
  subtotalCentavos: number;
  descuentoCentavos: number;
  totalCentavos: number;
  /** promo que generó descuento en esta línea (null si no hubo descuento) */
  promocion: Promocion | null;
}

export interface AvisoPromocion {
  promocion: Promocion;
  /** unidades que faltan para completar el siguiente grupo NxM */
  faltan: number;
}

export interface VentaCalculada {
  lineas: LineaCalculada[];
  subtotalCentavos: number;
  descuentoCentavos: number;
  totalCentavos: number;
  unidades: number;
  /** Promos NxM con un grupo incompleto: "agrega 1 más y sale gratis" */
  avisos: AvisoPromocion[];
}

/** La promo que aplica a un producto en un día. Por la regla de no-solape hay máximo una. */
export function promocionDe(
  productoId: string,
  diaId: string,
  promociones: Promocion[],
): Promocion | null {
  return (
    promociones.find(
      (p) =>
        (p.alcance === "todo_catalogo" || p.productos.includes(productoId)) &&
        (p.dias.length === 0 || p.dias.includes(diaId)),
    ) ?? null
  );
}

/**
 * Compara el ticket con las líneas que la base ya había guardado (reintento tras
 * un corte de señal). sinRegistrar: lo que se agregó después y falta cobrar.
 * guardadoDeMas: la venta guardada tiene algo que ya no está en el ticket.
 */
export function diferenciaDeLineas(
  ticket: LineaCarrito[],
  guardadas: LineaCarrito[],
): { sinRegistrar: LineaCarrito[]; guardadoDeMas: boolean } {
  const resto = new Map(guardadas.map((l) => [l.productoId, l.cantidad]));
  const sinRegistrar: LineaCarrito[] = [];
  for (const l of ticket) {
    const yaGuardada = resto.get(l.productoId) ?? 0;
    if (l.cantidad > yaGuardada) sinRegistrar.push({ productoId: l.productoId, cantidad: l.cantidad - yaGuardada });
    resto.set(l.productoId, Math.max(yaGuardada - l.cantidad, 0));
  }
  return { sinRegistrar, guardadoDeMas: [...resto.values()].some((n) => n > 0) };
}

/** round() de PostgreSQL sobre numeric: mitad hacia arriba (los montos son positivos). */
function dividirRedondeando(numerador: number, divisor: number): number {
  return Math.floor((2 * numerador + divisor) / (2 * divisor));
}

export function descuentoPorcentaje(precio: number, cantidad: number, porcentaje: number): number {
  // porcentaje es numeric(5,2): se pasa a centésimas para operar solo con enteros.
  const centesimas = Math.round(porcentaje * 100);
  return dividirRedondeando(precio * cantidad * centesimas, 10000);
}

export function calcularVenta(
  carrito: LineaCarrito[],
  catalogo: Map<string, ProductoCatalogo>,
  promociones: Promocion[],
  diaId: string,
): VentaCalculada {
  const filas = carrito
    .filter((l) => l.cantidad > 0 && catalogo.has(l.productoId))
    .map((l) => {
      const producto = catalogo.get(l.productoId)!;
      return {
        producto,
        cantidad: l.cantidad,
        // Las regalías (precio 0) no entran en promociones: no cuentan para un NxM.
        promo: producto.precioCentavos > 0 ? promocionDe(producto.id, diaId, promociones) : null,
        descuento: 0,
      };
    });

  // Porcentaje y precio especial: por línea.
  for (const f of filas) {
    if (f.promo?.tipo === "porcentaje" && f.promo.porcentaje != null) {
      f.descuento = descuentoPorcentaje(f.producto.precioCentavos, f.cantidad, f.promo.porcentaje);
    } else if (f.promo?.tipo === "precio_especial" && f.promo.precioEspecialCentavos != null) {
      f.descuento =
        Math.max(f.producto.precioCentavos - f.promo.precioEspecialCentavos, 0) * f.cantidad;
    }
  }

  // NxM: se juntan las unidades de todos los productos de la misma promo, se
  // ordenan de mayor a menor precio (empate: por id), se agrupan de N en N y en
  // cada grupo completo salen gratis las (N-M) más baratas.
  const avisos: AvisoPromocion[] = [];
  const porPromo = new Map<string, typeof filas>();
  for (const f of filas) {
    if (f.promo?.tipo !== "nxm") continue;
    const grupo = porPromo.get(f.promo.id) ?? [];
    grupo.push(f);
    porPromo.set(f.promo.id, grupo);
  }
  for (const grupo of porPromo.values()) {
    const promo = grupo[0].promo!;
    const lleva = promo.lleva!;
    const paga = promo.paga!;
    const unidades = grupo
      .flatMap((f) => Array.from({ length: f.cantidad }, () => f))
      .sort(
        (a, b) =>
          b.producto.precioCentavos - a.producto.precioCentavos ||
          (a.producto.id < b.producto.id ? -1 : a.producto.id > b.producto.id ? 1 : 0),
      );
    const gruposCompletos = Math.floor(unidades.length / lleva);
    unidades.forEach((f, i) => {
      const pos = i + 1;
      const enGrupoCompleto = Math.floor((pos - 1) / lleva) < gruposCompletos;
      const esGratis = ((pos - 1) % lleva) + 1 > paga;
      if (enGrupoCompleto && esGratis) f.descuento += f.producto.precioCentavos;
    });
    const sobran = unidades.length % lleva;
    if (sobran > 0) avisos.push({ promocion: promo, faltan: lleva - sobran });
  }

  const lineas: LineaCalculada[] = filas.map((f) => {
    const subtotal = f.producto.precioCentavos * f.cantidad;
    return {
      producto: f.producto,
      cantidad: f.cantidad,
      subtotalCentavos: subtotal,
      descuentoCentavos: f.descuento,
      totalCentavos: subtotal - f.descuento,
      // Una promo que no generó descuento no se registra en la línea.
      promocion: f.descuento > 0 ? f.promo : null,
    };
  });

  const subtotalCentavos = lineas.reduce((s, l) => s + l.subtotalCentavos, 0);
  const descuentoCentavos = lineas.reduce((s, l) => s + l.descuentoCentavos, 0);
  return {
    lineas,
    subtotalCentavos,
    descuentoCentavos,
    totalCentavos: subtotalCentavos - descuentoCentavos,
    unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
    avisos,
  };
}

// ---------------------------------------------------------------------------
// Pagos
// ---------------------------------------------------------------------------
import { dolaresACordobas, dolaresParaCubrir } from "../dinero";

export type MetodoPago = "efectivo" | "dolares" | "tarjeta" | "transferencia";

export interface PagoBorrador {
  id: string;
  metodo: MetodoPago;
  montoCentavos: number;
  /** solo efectivo */
  recibidoCentavos?: number | null;
  /**
   * efectivo o dólares: se tocó "Pago completo". El monto no se guarda fijo:
   * repartirPagos lo recalcula con lo que falta ahora (si cambia otro pago o la tasa).
   */
  completo?: boolean;
  /** solo dólares: lo que da el cliente, en centavos de US$ */
  dolaresCentavos?: number | null;
  /** solo dólares, lo pone repartirPagos: lo que valen en córdobas */
  equivalenteCentavos?: number;
  /** solo dólares, lo pone repartirPagos: no se escribió nada y se asume pago completo */
  dolaresPorDefecto?: boolean;
  /**
   * solo dólares, lo pone repartirPagos: con un centavo de dólar menos ya no
   * alcanzaba, así que lo que sobra es redondeo de la conversión y no se da
   * cambio. Misma regla que la columna venta_pagos.cambio_centavos.
   */
  sinCambioPorRedondeo?: boolean;
  /** solo tarjeta */
  ultimos4?: string;
  /** solo transferencia */
  referencia?: string;
}

export interface EstadoPagos {
  pagadoCentavos: number;
  /** positivo: falta cobrar; negativo: los montos se pasan del total */
  restanteCentavos: number;
  cambioCentavos: number;
  errores: Map<string, string>;
  listo: boolean;
}

/**
 * Decide cuánto cubre cada pago, en orden, para que la vendedora no tenga que
 * repartir montos a mano:
 *  - efectivo (C$ o US$): cubre lo que da el cliente, sin pasarse de lo que
 *    falta; lo que sobra es cambio. "Pago completo" se recalcula aquí con lo
 *    que falta (en US$, los mínimos que alcanzan: dolaresParaCubrir). Vacío y
 *    último, se reparte como completo para que el resto cuadre; vacío y no
 *    último, no cubre nada. En ambos casos evaluarPagos pide el monto;
 *  - el último pago con tarjeta o transferencia toma todo lo que falta;
 *  - uno que no es el último conserva el monto que se le escribió.
 * aCubrirCentavos es lo que faltaba cobrar cuando le tocó a ese pago.
 */
export function repartirPagos(
  totalCentavos: number,
  pagos: PagoBorrador[],
  tasaDolar: number,
): { pagos: PagoBorrador[]; aCubrirCentavos: number[] } {
  let falta = totalCentavos;
  const aCubrirCentavos: number[] = [];
  const repartidos = pagos.map((p, i) => {
    const disponible = Math.max(falta, 0);
    aCubrirCentavos.push(disponible);
    let monto: number;
    const esUltimo = i === pagos.length - 1;
    if (p.metodo === "efectivo") {
      const recibido = p.completo ? disponible : (p.recibidoCentavos ?? null);
      monto = recibido != null ? Math.min(recibido, disponible) : esUltimo ? disponible : 0;
      falta -= monto;
      return { ...p, montoCentavos: monto, recibidoCentavos: recibido };
    } else if (p.metodo === "dolares") {
      // Igual que el efectivo, pero lo que cubre es el equivalente en córdobas.
      const escritos = p.completo ? dolaresParaCubrir(disponible, tasaDolar) : p.dolaresCentavos || null;
      const porDefecto = escritos == null;
      const dolares = escritos ?? (esUltimo ? dolaresParaCubrir(disponible, tasaDolar) : 0);
      const equivalente = dolares ? dolaresACordobas(dolares, tasaDolar) : undefined;
      monto = Math.min(equivalente ?? 0, disponible);
      falta -= monto;
      const sinCambioPorRedondeo = dolares > 0 && dolaresACordobas(dolares - 1, tasaDolar) < monto;
      return {
        ...p,
        montoCentavos: monto,
        dolaresCentavos: dolares || null,
        equivalenteCentavos: equivalente,
        dolaresPorDefecto: porDefecto,
        sinCambioPorRedondeo,
      };
    } else if (esUltimo) monto = disponible;
    else monto = p.montoCentavos;
    falta -= monto;
    return { ...p, montoCentavos: monto };
  });
  return { pagos: repartidos, aCubrirCentavos };
}

/** Efectivo (C$ o US$) sin monto recibido: no se registra hasta que se escriba o se toque una opción. */
export const MONTO_RECIBIDO_FALTA = "Ingrese el monto recibido";

/** Valida los pagos con las mismas reglas que las restricciones de venta_pagos. */
export function evaluarPagos(totalCentavos: number, pagos: PagoBorrador[]): EstadoPagos {
  const errores = new Map<string, string>();
  let efectivos = 0;
  let enDolares = 0;
  let cambio = 0;

  for (const p of pagos) {
    // Sin monto recibido se avisa eso, aunque el pago haya quedado en C$0.
    if ((p.metodo === "efectivo" && p.recibidoCentavos == null) || (p.metodo === "dolares" && (p.dolaresPorDefecto || !p.dolaresCentavos))) {
      if (p.metodo === "efectivo") efectivos += 1;
      else enDolares += 1;
      errores.set(p.id, MONTO_RECIBIDO_FALTA);
      continue;
    }
    if (!(p.montoCentavos > 0)) {
      errores.set(p.id, "Este pago quedó en C$0: quítalo o ajusta los montos");
      continue;
    }
    if (p.metodo === "efectivo") {
      efectivos += 1;
      const recibido = p.recibidoCentavos!;
      if (recibido < p.montoCentavos) errores.set(p.id, "Lo recibido no alcanza");
      else cambio += recibido - p.montoCentavos;
    } else if (p.metodo === "dolares") {
      enDolares += 1;
      if (p.equivalenteCentavos == null) errores.set(p.id, MONTO_RECIBIDO_FALTA);
      else if (p.equivalenteCentavos < p.montoCentavos) errores.set(p.id, "Los dólares no alcanzan");
      else if (!p.sinCambioPorRedondeo) cambio += p.equivalenteCentavos - p.montoCentavos;
    } else if (p.metodo === "tarjeta") {
      if (!/^\d{4}$/.test(p.ultimos4 ?? "")) errores.set(p.id, "Faltan los últimos 4 dígitos");
    } else {
      const ref = (p.referencia ?? "").trim();
      if (ref.length < 3 || ref.length > 60) errores.set(p.id, "Escribe la referencia (3 a 60 caracteres)");
    }
  }
  if (enDolares > 1) {
    for (const p of pagos) if (p.metodo === "dolares") errores.set(p.id, "Solo un pago en dólares por venta");
  }
  if (efectivos > 1) {
    for (const p of pagos) if (p.metodo === "efectivo") errores.set(p.id, "Solo un pago en efectivo por venta");
  }

  const pagadoCentavos = pagos.reduce((s, p) => s + (p.montoCentavos > 0 ? p.montoCentavos : 0), 0);
  const restanteCentavos = totalCentavos - pagadoCentavos;
  return {
    pagadoCentavos,
    restanteCentavos,
    cambioCentavos: cambio,
    errores,
    listo: totalCentavos > 0 && pagos.length > 0 && restanteCentavos === 0 && errores.size === 0,
  };
}
