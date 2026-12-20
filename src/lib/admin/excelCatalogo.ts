import { aCentavos } from "../dinero";

// Lee la hoja de Excel del catálogo (columnas Código, Nombre y Precio) ya
// convertida en filas de celdas. La escritura del archivo y la plantilla están
// en plantillaCatalogo.ts, que solo corre en el navegador.

export type Celda = string | number | boolean | Date | null | undefined;

export interface FilaCatalogo {
  /** Número de fila en Excel, para que el error se encuentre en la hoja. */
  linea: number;
  codigo: string;
  nombre: string;
  precio: number | null;
  error: string | null;
}

export const COLUMNAS_CATALOGO = ["Código", "Nombre", "Precio"] as const;

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

type Columnas = { codigo: number; nombre: number; precio: number };

/** Busca la fila de títulos en las primeras filas de la hoja. */
function buscarTitulos(filas: Celda[][]): { fila: number; columnas: Columnas } | null {
  for (let i = 0; i < Math.min(filas.length, 10); i++) {
    const titulos = filas[i].map((c) => (typeof c === "string" ? normalizar(c) : ""));
    const codigo = titulos.findIndex((t) => t.startsWith("codigo"));
    const precio = titulos.findIndex((t) => t.startsWith("precio"));
    const nombre = titulos.findIndex((t) => t.startsWith("nombre") || t.startsWith("descripcion") || t.startsWith("producto"));
    if (codigo >= 0 && precio >= 0 && nombre >= 0) return { fila: i, columnas: { codigo, nombre, precio } };
  }
  return null;
}

function texto(c: Celda): string {
  if (c === null || c === undefined) return "";
  if (typeof c === "number") return String(c);
  return String(c).trim();
}

/** 950 → 95000; "1,250.50" → 125050; 0 → 0 (regalía); nada válido → null. */
function precioDe(c: Celda): number | null {
  if (typeof c === "number") return Number.isFinite(c) && c >= 0 ? Math.round(c * 100) : null;
  if (typeof c === "string" && c.trim()) return aCentavos(c.replace(/^c\$\s*/i, "").trim());
  return null;
}

export function leerFilasCatalogo(hoja: Celda[][]): FilaCatalogo[] {
  const titulos = buscarTitulos(hoja);
  // Sin títulos reconocibles: se asume el orden de la plantilla desde la primera fila.
  const desde = titulos ? titulos.fila + 1 : 0;
  const col = titulos?.columnas ?? { codigo: 0, nombre: 1, precio: 2 };

  const filas: FilaCatalogo[] = [];
  for (let i = desde; i < hoja.length; i++) {
    const celdas = hoja[i] ?? [];
    const crudoCodigo = celdas[col.codigo];
    const codigo = texto(crudoCodigo).toUpperCase();
    const nombre = texto(celdas[col.nombre]).replace(/\s+/g, " ");
    const crudoPrecio = celdas[col.precio];
    if (!codigo && !nombre && texto(crudoPrecio) === "") continue; // fila vacía

    const precio = precioDe(crudoPrecio);
    let error: string | null = null;
    if (crudoCodigo instanceof Date) error = "Excel convirtió el código en fecha: ponle formato de texto";
    else if (!codigo || /\s/.test(codigo)) error = "Código vacío o con espacios";
    else if (codigo.length > 40) error = "Código demasiado largo";
    else if (nombre.length < 2) error = "Falta el nombre";
    else if (nombre.length > 160) error = "Nombre demasiado largo";
    else if (precio === null) error = "Precio no válido (para una regalía, escribe 0)";
    filas.push({ linea: i + 1, codigo, nombre, precio, error });
  }

  const vistos = new Map<string, number>();
  for (const f of filas) {
    if (!f.error && vistos.has(f.codigo)) f.error = `Código repetido (fila ${vistos.get(f.codigo)})`;
    if (!vistos.has(f.codigo)) vistos.set(f.codigo, f.linea);
  }
  return filas;
}
