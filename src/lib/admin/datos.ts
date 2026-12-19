import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { obtenerAdmin, type SesionAdmin } from "./sesion";
import type { FilaFacturaDia } from "./facturar";
import { hoyEnManagua } from "./formato";

// Todo se lee con la sesión de la admin: el RLS de la base es quien decide.
// Una consulta que falla se lanza (la página muestra "reintentar"); una
// consulta sin filas es un estado normal.

type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

function exigir<T>({ data, error }: { data: T; error: { message: string } | null }, que: string): T {
  if (error) throw new Error(`panel admin (${que}): ${error.message}`);
  return data;
}

const n = (v: unknown) => (v == null ? 0 : Number(v));
const nn = (v: unknown) => (v == null ? null : Number(v));

/** La admin con sesión y su cliente; si no, al login. */
export async function exigirAdmin(): Promise<{ admin: SesionAdmin; supabase: Cliente }> {
  const admin = await obtenerAdmin();
  if (admin === "sin-sesion") redirect("/admin/login");
  if (admin === "no-admin") redirect("/");
  return { admin, supabase: await crearClienteServidor() };
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
export type EstadoDia = "pendiente" | "abierto" | "cerrado";

export interface Feria {
  id: string;
  nombre: string;
  lugar: string | null;
  fechaInicio: string;
  fechaFin: string;
  notas: string | null;
}

export interface ResumenDia {
  ventasValidas: number;
  ventasAnuladas: number;
  subtotal: number;
  descuento: number;
  total: number;
  efectivo: number;
  tarjeta: number;
  transferencia: number;
  /** lo que cubrieron los pagos en dólares, en C$ */
  dolares: number;
  /** US$ recibidos (lo que debe haber en la caja de dólares) */
  dolaresRecibidos: number;
  fondo: number;
  efectivoEsperado: number;
}

export interface DiaFeria {
  id: string;
  feriaId: string;
  fecha: string;
  estado: EstadoDia;
  fondo: number;
  abiertoEn: string | null;
  cerradoEn: string | null;
  abiertoPor: string | null;
  cerradoPor: string | null;
  efectivoEsperado: number | null;
  efectivoContado: number | null;
  diferencia: number | null;
  dolaresEsperados: number | null;
  dolaresContados: number | null;
  diferenciaDolares: number | null;
  notasCierre: string | null;
  resumen: ResumenDia;
}

export interface LineaVenta {
  codigo: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  descuento: number;
  total: number;
  promocion: string | null;
}

export interface PagoVenta {
  metodo: "efectivo" | "dolares" | "tarjeta" | "transferencia";
  monto: number;
  efectivoRecibido: number | null;
  dolaresRecibidos: number | null;
  tasaDolar: number | null;
  cambio: number | null;
  ultimos4: string | null;
  referencia: string | null;
}

export interface Venta {
  id: string;
  numero: number;
  creadoEn: string;
  vendedor: string;
  subtotal: number;
  descuento: number;
  total: number;
  anulada: boolean;
  motivoAnulacion: string | null;
  anuladaEn: string | null;
  anuladaPor: string | null;
  lineas: LineaVenta[];
  pagos: PagoVenta[];
}

export interface FilaFacturacion {
  codigo: string;
  nombre: string;
  precioUnitario: number;
  cantidad: number;
  descuento: number;
  total: number;
}

export interface FilaPromo {
  nombre: string;
  ventas: number;
  descuento: number;
}

export interface Reapertura {
  en: string;
  por: string;
  motivo: string;
}

export interface DetalleDia {
  dia: DiaFeria;
  feria: Feria;
  ventas: Venta[];
  facturacion: FilaFacturacion[];
  promos: FilaPromo[];
  reaperturas: Reapertura[];
  /** Otro día con la caja abierta (bloquea abrir o reabrir este). */
  otroAbierto: { id: string; fecha: string; feria: string } | null;
}

// ---------------------------------------------------------------------------
// Conversión de filas
// ---------------------------------------------------------------------------
/* eslint-disable @typescript-eslint/no-explicit-any */
function aFeria(f: any): Feria {
  return { id: f.id, nombre: f.nombre, lugar: f.lugar, fechaInicio: f.fecha_inicio, fechaFin: f.fecha_fin, notas: f.notas };
}

function aResumen(r: any | undefined, fondo: number): ResumenDia {
  return {
    ventasValidas: n(r?.ventas_validas),
    ventasAnuladas: n(r?.ventas_anuladas),
    subtotal: n(r?.subtotal_centavos),
    descuento: n(r?.descuento_centavos),
    total: n(r?.total_centavos),
    efectivo: n(r?.efectivo_centavos),
    tarjeta: n(r?.tarjeta_centavos),
    transferencia: n(r?.transferencia_centavos),
    dolares: n(r?.dolares_centavos),
    dolaresRecibidos: n(r?.dolares_recibidos_centavos),
    fondo,
    efectivoEsperado: r ? n(r.efectivo_esperado_centavos) : fondo,
  };
}

function aDia(d: any, resumen: any | undefined, nombres: Map<string, string>): DiaFeria {
  const fondo = n(d.fondo_caja_centavos);
  return {
    id: d.id,
    feriaId: d.feria_id,
    fecha: d.fecha,
    estado: d.estado,
    fondo,
    abiertoEn: d.abierto_en,
    cerradoEn: d.cerrado_en,
    abiertoPor: d.abierto_por ? (nombres.get(d.abierto_por) ?? null) : null,
    cerradoPor: d.cerrado_por ? (nombres.get(d.cerrado_por) ?? null) : null,
    efectivoEsperado: nn(d.efectivo_esperado_centavos),
    efectivoContado: nn(d.efectivo_contado_centavos),
    diferencia: nn(d.diferencia_centavos),
    dolaresEsperados: nn(d.dolares_esperados_centavos),
    dolaresContados: nn(d.dolares_contados_centavos),
    diferenciaDolares: nn(d.diferencia_dolares_centavos),
    notasCierre: d.notas_cierre,
    resumen: aResumen(resumen, fondo),
  };
}

const COLUMNAS_DIA =
  "id, feria_id, fecha, estado, fondo_caja_centavos, abierto_en, cerrado_en, abierto_por, cerrado_por, efectivo_esperado_centavos, efectivo_contado_centavos, diferencia_centavos, dolares_esperados_centavos, dolares_contados_centavos, diferencia_dolares_centavos, notas_cierre";

async function nombresDePerfiles(supabase: Cliente): Promise<Map<string, string>> {
  const filas = exigir(await supabase.from("perfiles").select("id, nombre"), "perfiles");
  return new Map((filas ?? []).map((p: any) => [p.id, p.nombre]));
}

// ---------------------------------------------------------------------------
// Día (una caja)
// ---------------------------------------------------------------------------
export async function cargarDia(supabase: Cliente, diaId: string): Promise<DetalleDia | null> {
  const diaFila = exigir(await supabase.from("feria_dias").select(COLUMNAS_DIA).eq("id", diaId).maybeSingle(), "día");
  if (!diaFila) return null;

  const [feriaR, resumenR, ventasR, factR, promosR, audR, abiertoR, nombres] = await Promise.all([
    supabase.from("ferias").select("id, nombre, lugar, fecha_inicio, fecha_fin, notas").eq("id", diaFila.feria_id).single(),
    supabase.from("v_resumen_dia").select("*").eq("feria_dia_id", diaId).maybeSingle(),
    supabase
      .from("v_ventas")
      .select(
        "id, numero, creado_en, vendedor_nombre, subtotal_centavos, descuento_centavos, total_centavos, anulada, motivo_anulacion, anulada_en",
      )
      .eq("feria_dia_id", diaId)
      .order("numero", { ascending: false }),
    supabase.from("v_facturacion_dia").select("*").eq("feria_dia_id", diaId),
    supabase.from("v_descuentos_promocion").select("*").eq("feria_dia_id", diaId),
    supabase
      .from("auditoria")
      .select("ocurrido_en, actor_id, despues")
      .eq("tabla", "feria_dias")
      .eq("accion", "REABRIR_DIA")
      .eq("registro_id", diaId)
      .order("ocurrido_en", { ascending: false }),
    supabase.from("feria_dias").select("id, fecha, ferias(nombre)").eq("estado", "abierto").neq("id", diaId).maybeSingle(),
    nombresDePerfiles(supabase),
  ]);

  const feria = aFeria(exigir(feriaR, "feria"));
  const ventasFilas = exigir(ventasR, "ventas") ?? [];

  // Se filtran por el día a través de la venta (una lista de ids no cabe en la URL en un día largo).
  let lineas: any[] = [];
  let pagos: any[] = [];
  let anulaciones: any[] = [];
  if (ventasFilas.length) {
    const [l, p, a] = await Promise.all([
      supabase
        .from("venta_lineas")
        .select(
          "venta_id, codigo, nombre, precio_unitario_centavos, cantidad, descuento_centavos, total_centavos, promocion_nombre, ventas!inner(feria_dia_id)",
        )
        .eq("ventas.feria_dia_id", diaId),
      supabase
        .from("venta_pagos")
        .select(
          "venta_id, metodo, monto_centavos, efectivo_recibido_centavos, dolares_recibidos_centavos, tasa_dolar, cambio_centavos, tarjeta_ultimos4, referencia, ventas!inner(feria_dia_id)",
        )
        .eq("ventas.feria_dia_id", diaId),
      supabase.from("anulaciones").select("venta_id, anulada_por, ventas!inner(feria_dia_id)").eq("ventas.feria_dia_id", diaId),
    ]);
    lineas = exigir(l, "líneas") ?? [];
    pagos = exigir(p, "pagos") ?? [];
    anulaciones = exigir(a, "anulaciones") ?? [];
  }
  const anuladaPor = new Map(anulaciones.map((a) => [a.venta_id, nombres.get(a.anulada_por) ?? null]));

  const ventas: Venta[] = ventasFilas.map((v: any) => ({
    id: v.id,
    numero: v.numero,
    creadoEn: v.creado_en,
    vendedor: v.vendedor_nombre,
    subtotal: n(v.subtotal_centavos),
    descuento: n(v.descuento_centavos),
    total: n(v.total_centavos),
    anulada: v.anulada,
    motivoAnulacion: v.motivo_anulacion,
    anuladaEn: v.anulada_en,
    anuladaPor: anuladaPor.get(v.id) ?? null,
    lineas: lineas
      .filter((l) => l.venta_id === v.id)
      .map((l) => ({
        codigo: l.codigo,
        nombre: l.nombre,
        precioUnitario: n(l.precio_unitario_centavos),
        cantidad: l.cantidad,
        descuento: n(l.descuento_centavos),
        total: n(l.total_centavos),
        promocion: l.promocion_nombre,
      }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true })),
    pagos: pagos
      .filter((p) => p.venta_id === v.id)
      .map((p) => ({
        metodo: p.metodo,
        monto: n(p.monto_centavos),
        efectivoRecibido: nn(p.efectivo_recibido_centavos),
        dolaresRecibidos: nn(p.dolares_recibidos_centavos),
        tasaDolar: nn(p.tasa_dolar),
        cambio: nn(p.cambio_centavos),
        ultimos4: p.tarjeta_ultimos4,
        referencia: p.referencia,
      })),
  }));

  const abierto = exigir(abiertoR, "día abierto") as any;
  return {
    dia: aDia(diaFila, exigir(resumenR, "resumen"), nombres),
    feria,
    ventas,
    facturacion: aFacturacion(exigir(factR, "facturación") ?? []),
    promos: aPromos(exigir(promosR, "promos") ?? []),
    reaperturas: (exigir(audR, "auditoría") ?? []).map((r: any) => ({
      en: r.ocurrido_en,
      por: nombres.get(r.actor_id) ?? "Administración",
      motivo: r.despues?.motivo ?? "",
    })),
    otroAbierto: abierto ? { id: abierto.id, fecha: abierto.fecha, feria: abierto.ferias?.nombre ?? "" } : null,
  };
}

/** Suma filas de v_facturacion_dia por código y precio (sirve para uno o varios días). */
function aFacturacion(filas: any[]): FilaFacturacion[] {
  const porClave = new Map<string, FilaFacturacion>();
  for (const f of filas) {
    const clave = `${f.codigo}|${f.precio_unitario_centavos}`;
    const previa = porClave.get(clave);
    if (previa) {
      previa.cantidad += n(f.cantidad);
      previa.descuento += n(f.descuento_centavos);
      previa.total += n(f.total_centavos);
    } else {
      porClave.set(clave, {
        codigo: f.codigo,
        nombre: f.nombre,
        precioUnitario: n(f.precio_unitario_centavos),
        cantidad: n(f.cantidad),
        descuento: n(f.descuento_centavos),
        total: n(f.total_centavos),
      });
    }
  }
  return [...porClave.values()].sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
}

function aPromos(filas: any[]): FilaPromo[] {
  const porNombre = new Map<string, FilaPromo>();
  for (const f of filas) {
    const previa = porNombre.get(f.promocion_id);
    if (previa) {
      previa.ventas += n(f.ventas);
      previa.descuento += n(f.descuento_centavos);
    } else {
      porNombre.set(f.promocion_id, { nombre: f.promocion_nombre, ventas: n(f.ventas), descuento: n(f.descuento_centavos) });
    }
  }
  return [...porNombre.values()].sort((a, b) => b.descuento - a.descuento);
}

// ---------------------------------------------------------------------------
// Hoy: el día abierto, o qué abrir y qué se cerró
// ---------------------------------------------------------------------------
export interface DiaEnLista {
  id: string;
  fecha: string;
  estado: EstadoDia;
  feriaId: string;
  feria: string;
  lugar: string | null;
  total: number;
  ventas: number;
  diferencia: number | null;
}

export type Hoy =
  | { tipo: "abierto"; diaId: string }
  | { tipo: "cerrado"; hoy: string; porAbrir: DiaEnLista[]; cerrados: DiaEnLista[]; hayFerias: boolean };

export async function cargarHoy(supabase: Cliente): Promise<Hoy> {
  const abierto = exigir(await supabase.from("feria_dias").select("id").eq("estado", "abierto").maybeSingle(), "día abierto");
  if (abierto) return { tipo: "abierto", diaId: abierto.id };

  const hoy = hoyEnManagua();
  const [pendR, cerrR, hayR] = await Promise.all([
    supabase
      .from("feria_dias")
      .select("id, fecha, estado, feria_id, ferias(nombre, lugar)")
      .eq("estado", "pendiente")
      .gte("fecha", hoy)
      .order("fecha")
      .limit(6),
    supabase
      .from("feria_dias")
      .select("id, fecha, estado, feria_id, diferencia_centavos, ferias(nombre, lugar)")
      .eq("estado", "cerrado")
      .order("fecha", { ascending: false })
      .limit(4),
    supabase.from("ferias").select("id", { count: "exact", head: true }),
  ]);
  const pendientes = exigir(pendR, "por abrir") ?? [];
  const cerrados = exigir(cerrR, "cerrados") ?? [];
  if (hayR.error) throw new Error(`panel admin (ferias): ${hayR.error.message}`);

  const totales = await totalesDeDias(supabase, cerrados.map((d: any) => d.id));
  const aLista = (d: any): DiaEnLista => ({
    id: d.id,
    fecha: d.fecha,
    estado: d.estado,
    feriaId: d.feria_id,
    feria: d.ferias?.nombre ?? "",
    lugar: d.ferias?.lugar ?? null,
    total: totales.get(d.id)?.total ?? 0,
    ventas: totales.get(d.id)?.ventas ?? 0,
    diferencia: nn(d.diferencia_centavos),
  });
  return {
    tipo: "cerrado",
    hoy,
    porAbrir: pendientes.map(aLista),
    cerrados: cerrados.map(aLista),
    hayFerias: (hayR.count ?? 0) > 0,
  };
}

async function totalesDeDias(supabase: Cliente, ids: string[]) {
  const mapa = new Map<string, { total: number; ventas: number }>();
  if (!ids.length) return mapa;
  const filas = exigir(
    await supabase.from("v_resumen_dia").select("feria_dia_id, total_centavos, ventas_validas").in("feria_dia_id", ids),
    "totales",
  );
  for (const f of filas ?? []) mapa.set(f.feria_dia_id, { total: n(f.total_centavos), ventas: n(f.ventas_validas) });
  return mapa;
}

// ---------------------------------------------------------------------------
// Ferias
// ---------------------------------------------------------------------------
export interface FeriaEnLista extends Feria {
  dias: { id: string; fecha: string; estado: EstadoDia }[];
  total: number;
  ventas: number;
  productos: number;
}

export async function cargarFerias(supabase: Cliente): Promise<FeriaEnLista[]> {
  const [feriasR, resumenR, prodR] = await Promise.all([
    supabase
      .from("ferias")
      .select("id, nombre, lugar, fecha_inicio, fecha_fin, notas, feria_dias(id, fecha, estado)")
      .order("fecha_inicio", { ascending: false }),
    supabase.from("v_resumen_dia").select("feria_id, total_centavos, ventas_validas"),
    supabase.from("feria_productos").select("feria_id").eq("activo", true),
  ]);
  const totales = new Map<string, { total: number; ventas: number }>();
  for (const r of exigir(resumenR, "resumen") ?? []) {
    const t = totales.get(r.feria_id) ?? { total: 0, ventas: 0 };
    t.total += n(r.total_centavos);
    t.ventas += n(r.ventas_validas);
    totales.set(r.feria_id, t);
  }
  const productos = new Map<string, number>();
  for (const p of exigir(prodR, "productos") ?? []) productos.set(p.feria_id, (productos.get(p.feria_id) ?? 0) + 1);

  return (exigir(feriasR, "ferias") ?? []).map((f: any) => ({
    ...aFeria(f),
    dias: [...(f.feria_dias ?? [])].sort((a: any, b: any) => a.fecha.localeCompare(b.fecha)),
    total: totales.get(f.id)?.total ?? 0,
    ventas: totales.get(f.id)?.ventas ?? 0,
    productos: productos.get(f.id) ?? 0,
  }));
}

export async function cargarFeria(supabase: Cliente, feriaId: string): Promise<{ feria: Feria; dias: DiaFeria[] } | null> {
  const feriaFila = exigir(
    await supabase.from("ferias").select("id, nombre, lugar, fecha_inicio, fecha_fin, notas").eq("id", feriaId).maybeSingle(),
    "feria",
  );
  if (!feriaFila) return null;
  const [diasR, resumenR, nombres] = await Promise.all([
    supabase.from("feria_dias").select(COLUMNAS_DIA).eq("feria_id", feriaId).order("fecha"),
    supabase.from("v_resumen_dia").select("*").eq("feria_id", feriaId),
    nombresDePerfiles(supabase),
  ]);
  const resumenes = new Map((exigir(resumenR, "resumen") ?? []).map((r: any) => [r.feria_dia_id, r]));
  return {
    feria: aFeria(feriaFila),
    dias: (exigir(diasR, "días") ?? []).map((d: any) => aDia(d, resumenes.get(d.id), nombres)),
  };
}

export interface ReporteFeria {
  vendedores: { nombre: string; ventas: number; total: number }[];
}

/** Lo vendido por cada vendedor (el detalle por producto está en Facturar). */
export async function cargarReporteFeria(supabase: Cliente, diaIds: string[]): Promise<ReporteFeria> {
  if (!diaIds.length) return { vendedores: [] };
  const ventasR = await supabase.from("v_ventas").select("vendedor_nombre, total_centavos").in("feria_dia_id", diaIds).eq("anulada", false);
  const vendedores = new Map<string, { nombre: string; ventas: number; total: number }>();
  for (const v of exigir(ventasR, "ventas") ?? []) {
    const fila = vendedores.get(v.vendedor_nombre) ?? { nombre: v.vendedor_nombre, ventas: 0, total: 0 };
    fila.ventas += 1;
    fila.total += n(v.total_centavos);
    vendedores.set(v.vendedor_nombre, fila);
  }
  return { vendedores: [...vendedores.values()].sort((a, b) => b.total - a.total) };
}

// ---------------------------------------------------------------------------
// Catálogo y promociones
// ---------------------------------------------------------------------------
export interface ProductoFeria {
  id: string;
  productoId: string;
  codigo: string;
  nombre: string;
  precio: number;
  activo: boolean;
  /** Ya se vendió: no se puede quitar, solo desactivar. */
  vendido: boolean;
}

export async function cargarCatalogo(supabase: Cliente, feriaId: string): Promise<ProductoFeria[]> {
  const [catR, vendR] = await Promise.all([
    supabase
      .from("feria_productos")
      .select("id, producto_id, precio_centavos, activo, productos(codigo, nombre)")
      .eq("feria_id", feriaId),
    supabase.from("venta_lineas").select("feria_producto_id").eq("feria_id", feriaId),
  ]);
  const vendidos = new Set((exigir(vendR, "vendidos") ?? []).map((l: any) => l.feria_producto_id));
  return (exigir(catR, "catálogo") ?? [])
    .map((p: any) => ({
      id: p.id,
      productoId: p.producto_id,
      codigo: p.productos.codigo,
      nombre: p.productos.nombre,
      precio: n(p.precio_centavos),
      activo: p.activo,
      vendido: vendidos.has(p.id),
    }))
    .sort((a: ProductoFeria, b: ProductoFeria) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
}

export interface PromocionAdmin {
  id: string;
  nombre: string;
  tipo: "nxm" | "porcentaje" | "precio_especial";
  alcance: "productos" | "todo_catalogo";
  lleva: number | null;
  paga: number | null;
  porcentaje: number | null;
  precioEspecial: number | null;
  activa: boolean;
  productos: string[];
  dias: string[];
  usada: boolean;
}

export async function cargarPromociones(supabase: Cliente, feriaId: string): Promise<PromocionAdmin[]> {
  const [promR, usadasR] = await Promise.all([
    supabase
      .from("promociones")
      .select(
        "id, nombre, tipo, alcance, lleva, paga, porcentaje, precio_especial_centavos, activa, creado_en, promocion_productos(feria_producto_id), promocion_dias(feria_dia_id)",
      )
      .eq("feria_id", feriaId)
      .order("creado_en"),
    supabase.from("venta_lineas").select("promocion_id").eq("feria_id", feriaId).not("promocion_id", "is", null),
  ]);
  const usadas = new Set((exigir(usadasR, "promos usadas") ?? []).map((l: any) => l.promocion_id));
  return (exigir(promR, "promociones") ?? []).map((p: any) => ({
    id: p.id,
    nombre: p.nombre,
    tipo: p.tipo,
    alcance: p.alcance,
    lleva: p.lleva,
    paga: p.paga,
    porcentaje: nn(p.porcentaje),
    precioEspecial: nn(p.precio_especial_centavos),
    activa: p.activa,
    productos: (p.promocion_productos ?? []).map((x: any) => x.feria_producto_id),
    dias: (p.promocion_dias ?? []).map((x: any) => x.feria_dia_id),
    usada: usadas.has(p.id),
  }));
}

/** Otras ferias, para copiar catálogo o promociones. */
export async function cargarOtrasFerias(supabase: Cliente, excepto?: string): Promise<{ id: string; nombre: string; fechaInicio: string; fechaFin: string }[]> {
  let q = supabase.from("ferias").select("id, nombre, fecha_inicio, fecha_fin").order("fecha_inicio", { ascending: false });
  if (excepto) q = q.neq("id", excepto);
  return (exigir(await q, "ferias") ?? []).map((f: any) => ({
    id: f.id,
    nombre: f.nombre,
    fechaInicio: f.fecha_inicio,
    fechaFin: f.fecha_fin,
  }));
}

// ---------------------------------------------------------------------------
// Vendedores y ajustes
// ---------------------------------------------------------------------------
export interface Persona {
  id: string;
  nombre: string;
  rol: "admin" | "vendedor";
  activo: boolean;
  creadoEn: string;
}

export async function cargarPersonas(supabase: Cliente): Promise<Persona[]> {
  const filas = exigir(
    await supabase.from("perfiles").select("id, nombre, rol, activo, creado_en").order("nombre"),
    "perfiles",
  );
  return (filas ?? []).map((p: any) => ({ id: p.id, nombre: p.nombre, rol: p.rol, activo: p.activo, creadoEn: p.creado_en }));
}

export async function cargarAjustes(supabase: Cliente): Promise<{ tasaDolar: number; actualizadoEn: string | null }> {
  const fila = exigir(await supabase.from("ajustes").select("tasa_dolar, actualizado_en").maybeSingle(), "ajustes");
  return { tasaDolar: fila ? Number(fila.tasa_dolar) : 36.62, actualizadoEn: fila?.actualizado_en ?? null };
}

// ---------------------------------------------------------------------------
// Resumen para facturar
// ---------------------------------------------------------------------------
export interface DatosFacturar {
  feria: { nombre: string; lugar: string | null };
  dias: { id: string; fecha: string; estado: EstadoDia }[];
  filas: FilaFacturaDia[];
}

/** Días de la feria y lo vendido en cada uno, producto por producto. */
export async function cargarFacturar(supabase: Cliente, feriaId: string): Promise<DatosFacturar | null> {
  const feriaFila = exigir(await supabase.from("ferias").select("nombre, lugar").eq("id", feriaId).maybeSingle(), "feria");
  if (!feriaFila) return null;
  const feria = { nombre: feriaFila.nombre as string, lugar: (feriaFila.lugar as string | null) ?? null };
  const dias = (exigir(await supabase.from("feria_dias").select("id, fecha, estado").eq("feria_id", feriaId).order("fecha"), "días") ?? []).map(
    (d: any) => ({ id: d.id as string, fecha: d.fecha as string, estado: d.estado as EstadoDia }),
  );
  if (!dias.length) return { feria, dias, filas: [] };
  const filas = exigir(
    await supabase
      .from("v_facturacion_dia")
      .select("feria_dia_id, codigo, nombre, precio_unitario_centavos, cantidad, descuento_centavos, total_centavos")
      .in(
        "feria_dia_id",
        dias.map((d) => d.id),
      ),
    "facturación",
  );
  return {
    feria,
    dias,
    filas: (filas ?? []).map((f: any) => ({
      diaId: f.feria_dia_id,
      codigo: f.codigo,
      nombre: f.nombre,
      precioUnitario: n(f.precio_unitario_centavos),
      cantidad: n(f.cantidad),
      descuento: n(f.descuento_centavos),
      total: n(f.total_centavos),
    })),
  };
}
