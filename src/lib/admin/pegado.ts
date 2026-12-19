import { aCentavos } from "../dinero";

// Lee lo que se pega desde Excel en el catálogo: columnas Código, Nombre y
// Precio. Al copiar celdas, Excel separa con tabulador; también se acepta ";".

export type FilaPegada = { linea: number; codigo: string; nombre: string; precio: number | null; error: string | null };

export function leerPegado(texto: string): FilaPegada[] {
  const filas: FilaPegada[] = [];
  texto.split(/\r?\n/).forEach((cruda, i) => {
    if (!cruda.trim()) return;
    const cols = (cruda.includes("\t") ? cruda.split("\t") : cruda.split(";")).map((c) => c.trim());
    while (cols.length > 1 && cols[cols.length - 1] === "") cols.pop(); // celdas vacías al final
    const [codigo = "", ...resto] = cols;
    const precioTexto = resto.length >= 2 ? resto[resto.length - 1] : "";
    const nombre = resto.length >= 2 ? resto.slice(0, -1).join(" ").trim() : (resto[0] ?? "");
    const precio = precioTexto ? aCentavos(precioTexto) : null;
    // Una primera fila sin precio numérico es el encabezado de la hoja.
    if (filas.length === 0 && precio === null && /c[oó]digo|precio|nombre/i.test(cruda)) return;
    let error: string | null = null;
    if (!codigo || /\s/.test(codigo)) error = "Código vacío o con espacios";
    else if (nombre.length < 2) error = "Falta el nombre";
    else if (!precio) error = "Precio no válido";
    filas.push({ linea: i + 1, codigo: codigo.toUpperCase(), nombre, precio, error });
  });
  const vistos = new Map<string, number>();
  for (const f of filas) {
    if (!f.error && vistos.has(f.codigo)) f.error = `Código repetido (fila ${vistos.get(f.codigo)})`;
    vistos.set(f.codigo, f.linea);
  }
  return filas;
}

