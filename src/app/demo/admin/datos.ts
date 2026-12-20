import type { DetalleDia, Persona, ProductoFeria, PromocionAdmin, Venta } from "@/lib/admin/datos";

// DATOS DE DEMOSTRACIÓN (inventados) para revisar el panel sin base de datos.
// Solo los usan las páginas de /demo, que no existen en producción.

const C = (cordobas: number) => Math.round(cordobas * 100);

export const feriaDemo = {
  id: "00000000-0000-4000-8000-000000000001",
  nombre: "Feria Navideña Galerías",
  lugar: "Galerías Santo Domingo, Managua",
  fechaInicio: "2026-12-15",
  fechaFin: "2026-12-21",
  notas: null,
};

export const productosDemo: ProductoFeria[] = [
  ["01-0078", "Pulsera permanente oro 18k", 900, true, true],
  ["01-0079", "Pulsera permanente plata 925", 700, true, true],
  ["01-0102", "Pulsera tejida con dije de concha", 450, true, false],
  ["02-0011", "Aretes argolla mediana dorados", 450.5, true, true],
  ["02-0034", "Aretes perla de río", 520, true, false],
  ["02-0040", "Aretes trepadores con zirconia", 680, false, false],
  ["03-0005", "Cadena con inicial", 850, true, true],
  ["03-0019", "Cadena eslabón cubano", 1200, true, false],
  ["04-0002", "Anillo solitario ajustable", 300, true, true],
  ["04-0015", "Anillo de tres aros", 380, true, false],
  ["09-0001", "Bolsita de regalo", 0, true, true],
].map(([codigo, nombre, precio, activo, vendido], i) => ({
  id: `fp-${i}`,
  productoId: `p-${i}`,
  codigo: codigo as string,
  nombre: nombre as string,
  precio: C(precio as number),
  activo: activo as boolean,
  vendido: vendido as boolean,
}));

export const diasDemo = ["15", "16", "17", "18", "19", "20", "21"].map((d) => ({ id: `dia-${d}`, fecha: `2026-12-${d}` }));

export const promocionesDemo: PromocionAdmin[] = [
  {
    id: "pr-1", nombre: "2x1 pulseras", tipo: "nxm", alcance: "productos", lleva: 2, paga: 1, porcentaje: null, precioEspecial: null,
    activa: true, productos: ["fp-0", "fp-1", "fp-2"], dias: [], usada: true,
  },
  {
    id: "pr-2", nombre: "10% aretes el fin de semana", tipo: "porcentaje", alcance: "productos", lleva: null, paga: null, porcentaje: 10,
    precioEspecial: null, activa: true, productos: ["fp-3", "fp-4"], dias: ["dia-19", "dia-20"], usada: false,
  },
  {
    id: "pr-3", nombre: "Anillos a C$250", tipo: "precio_especial", alcance: "productos", lleva: null, paga: null, porcentaje: null,
    precioEspecial: C(250), activa: false, productos: ["fp-8", "fp-9"], dias: [], usada: false,
  },
];

export const personasDemo: Persona[] = [
  { id: "u-admin", nombre: "Diego Silva", rol: "admin", activo: true, creadoEn: "2026-11-01T10:00:00Z" },
  { id: "u-1", nombre: "María José", rol: "vendedor", activo: true, creadoEn: "2026-11-20T10:00:00Z" },
  { id: "u-2", nombre: "Ana Lucía", rol: "vendedor", activo: true, creadoEn: "2026-11-20T10:00:00Z" },
  { id: "u-3", nombre: "Karla", rol: "vendedor", activo: false, creadoEn: "2026-11-02T10:00:00Z" },
];

function venta(numero: number, hora: string, vendedor: string, lineas: Venta["lineas"], pagos: Venta["pagos"], anulada?: string): Venta {
  const subtotal = lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0);
  const descuento = lineas.reduce((s, l) => s + l.descuento, 0);
  return {
    id: `v-${numero}`,
    numero,
    creadoEn: `2026-12-17T${hora}:00-06:00`,
    vendedor,
    subtotal,
    descuento,
    total: subtotal - descuento,
    anulada: Boolean(anulada),
    motivoAnulacion: anulada ?? null,
    anuladaEn: anulada ? `2026-12-17T${hora}:30-06:00` : null,
    anuladaPor: anulada ? "Diego Silva" : null,
    lineas,
    pagos,
  };
}

const l = (codigo: string, nombre: string, precio: number, cantidad = 1, descuento = 0, promocion: string | null = null) => ({
  codigo, nombre, precioUnitario: C(precio), cantidad, descuento: C(descuento), total: C(precio * cantidad - descuento), promocion,
});
const efectivo = (monto: number, recibido: number) => ({
  metodo: "efectivo" as const, monto: C(monto), efectivoRecibido: C(recibido), dolaresRecibidos: null, tasaDolar: null, cambio: C(recibido - monto), ultimos4: null, referencia: null,
});
const tarjeta = (monto: number, ultimos4: string) => ({
  metodo: "tarjeta" as const, monto: C(monto), efectivoRecibido: null, dolaresRecibidos: null, tasaDolar: null, cambio: null, ultimos4, referencia: null,
});
const transferencia = (monto: number, referencia: string) => ({
  metodo: "transferencia" as const, monto: C(monto), efectivoRecibido: null, dolaresRecibidos: null, tasaDolar: null, cambio: null, ultimos4: null, referencia,
});
const dolares = (monto: number, usd: number, cambio: number) => ({
  metodo: "dolares" as const, monto: C(monto), efectivoRecibido: null, dolaresRecibidos: C(usd), tasaDolar: 36.62, cambio: C(cambio), ultimos4: null, referencia: null,
});

const ventasDemo: Venta[] = [
  venta(15, "17:55", "Ana Lucía", [l("09-0001", "Bolsita de regalo", 0, 3)], []),
  venta(14, "17:42", "María José", [l("03-0005", "Cadena con inicial", 850)], [tarjeta(850, "4821")]),
  venta(13, "17:20", "Ana Lucía", [l("01-0078", "Pulsera permanente oro 18k", 900, 2, 900, "2x1 pulseras")], [efectivo(900, 1000)]),
  venta(12, "16:58", "María José", [l("02-0011", "Aretes argolla mediana dorados", 450.5), l("04-0002", "Anillo solitario ajustable", 300)], [dolares(750.5, 25, 165)]),
  venta(11, "16:31", "Ana Lucía", [l("03-0019", "Cadena eslabón cubano", 1200)], [transferencia(1200, "BAC 99812")], "La clienta se arrepintió antes de irse"),
  venta(10, "15:47", "María José", [l("01-0079", "Pulsera permanente plata 925", 700), l("02-0034", "Aretes perla de río", 520)], [efectivo(600, 600), tarjeta(620, "1190")]),
  venta(9, "15:10", "Ana Lucía", [l("04-0015", "Anillo de tres aros", 380, 2)], [efectivo(760, 800)]),
];

const valida = ventasDemo.filter((v) => !v.anulada);
const suma = (m: string) => valida.reduce((s, v) => s + v.pagos.filter((p) => p.metodo === m).reduce((a, p) => a + p.monto, 0), 0);
const cambioDolares = valida.reduce((s, v) => s + v.pagos.filter((p) => p.metodo === "dolares").reduce((a, p) => a + (p.cambio ?? 0), 0), 0);
const fondo = C(3500);
const efectivoEsperado = fondo + suma("efectivo") - cambioDolares;
const dolaresRecibidos = valida.reduce((s, v) => s + v.pagos.reduce((a, p) => a + (p.dolaresRecibidos ?? 0), 0), 0);

const resumen = {
  ventasValidas: valida.length,
  ventasAnuladas: ventasDemo.length - valida.length,
  subtotal: valida.reduce((s, v) => s + v.subtotal, 0),
  descuento: valida.reduce((s, v) => s + v.descuento, 0),
  total: valida.reduce((s, v) => s + v.total, 0),
  efectivo: suma("efectivo"),
  tarjeta: suma("tarjeta"),
  transferencia: suma("transferencia"),
  dolares: suma("dolares"),
  dolaresRecibidos,
  fondo,
  efectivoEsperado,
};

const baseDia = {
  id: "dia-17",
  feriaId: feriaDemo.id,
  fecha: "2026-12-17",
  fondo,
  abiertoEn: "2026-12-17T14:02:00-06:00",
  cerradoEn: null,
  abiertoPor: "Diego Silva",
  cerradoPor: null,
  efectivoEsperado: null,
  efectivoContado: null,
  diferencia: null,
  dolaresEsperados: null,
  dolaresContados: null,
  diferenciaDolares: null,
  notasCierre: null,
  resumen,
};

const facturacion = [
  ["01-0078", "Pulsera permanente oro 18k", 900, 2, 900],
  ["01-0079", "Pulsera permanente plata 925", 700, 1, 0],
  ["02-0011", "Aretes argolla mediana dorados", 450.5, 1, 0],
  ["02-0034", "Aretes perla de río", 520, 1, 0],
  ["03-0005", "Cadena con inicial", 850, 1, 0],
  ["04-0002", "Anillo solitario ajustable", 300, 1, 0],
  ["04-0015", "Anillo de tres aros", 380, 2, 0],
].map(([codigo, nombre, precio, cantidad, descuento]) => ({
  codigo: codigo as string,
  nombre: nombre as string,
  precioUnitario: C(precio as number),
  cantidad: cantidad as number,
  descuento: C(descuento as number),
  total: C((precio as number) * (cantidad as number) - (descuento as number)),
}));

export const diaAbiertoDemo: DetalleDia = {
  dia: { ...baseDia, estado: "abierto" },
  feria: feriaDemo,
  ventas: ventasDemo,
  facturacion,
  promos: [{ nombre: "2x1 pulseras", ventas: 1, descuento: C(900) }],
  reaperturas: [],
  otroAbierto: null,
};

export const diaCerradoDemo: DetalleDia = {
  ...diaAbiertoDemo,
  dia: {
    ...baseDia,
    estado: "cerrado",
    cerradoEn: "2026-12-17T20:15:00-06:00",
    cerradoPor: "Diego Silva",
    efectivoEsperado,
    efectivoContado: efectivoEsperado - C(50),
    diferencia: -C(50),
    dolaresEsperados: dolaresRecibidos,
    dolaresContados: dolaresRecibidos,
    diferenciaDolares: 0,
    notasCierre: "Faltaron C$50, posiblemente un cambio mal dado.",
  },
  reaperturas: [{ en: "2026-12-17T20:40:00-06:00", por: "Diego Silva", motivo: "Faltaba registrar una venta con tarjeta" }],
};

export const diaPendienteDemo: DetalleDia = {
  ...diaAbiertoDemo,
  dia: {
    ...baseDia,
    estado: "pendiente",
    abiertoEn: null,
    abiertoPor: null,
    resumen: { ...resumen, ventasValidas: 0, ventasAnuladas: 0, subtotal: 0, descuento: 0, total: 0, efectivo: 0, tarjeta: 0, transferencia: 0, dolares: 0, dolaresRecibidos: 0, efectivoEsperado: fondo },
  },
  ventas: [],
  facturacion: [],
  promos: [],
};

// Resumen para facturar: tres días con ventas (el 17 sigue abierto).
const fd = (diaId: string, codigo: string, precio: number, cantidad: number, descuento = 0) => {
  const p = productosDemo.find((x) => x.codigo === codigo)!;
  return { diaId, codigo, nombre: p.nombre, precioUnitario: C(precio), cantidad, descuento: C(descuento), total: C(precio * cantidad - descuento) };
};
export const diasFacturarDemo = diasDemo.map((d) => ({
  ...d,
  estado: (d.fecha < "2026-12-17" ? "cerrado" : d.fecha === "2026-12-17" ? "abierto" : "pendiente") as "cerrado" | "abierto" | "pendiente",
}));
export const filasFacturarDemo = [
  fd("dia-15", "01-0078", 900, 4, 1800),
  fd("dia-15", "02-0011", 450.5, 3),
  fd("dia-15", "03-0005", 850, 2),
  fd("dia-15", "04-0002", 300, 5),
  fd("dia-16", "01-0078", 900, 2, 900),
  fd("dia-16", "01-0079", 700, 3, 700),
  fd("dia-16", "02-0034", 520, 2),
  fd("dia-16", "03-0019", 1200, 1),
  fd("dia-17", "01-0078", 950, 1),
  fd("dia-17", "04-0015", 380, 2),
  fd("dia-17", "02-0011", 450.5, 1),
  fd("dia-17", "09-0001", 0, 3),
];
