// Archivo de Excel del catálogo, en el navegador: la plantilla que se descarga
// y la lectura del archivo lleno. Las librerías se cargan solo al usarlas.
import { COLUMNAS_CATALOGO, leerFilasCatalogo, type Celda, type FilaCatalogo } from "./excelCatalogo";

const TURQUESA = "#1A7477"; // marca-700: contraste suficiente con texto blanco
const PANEL = "#F2F8F8";
const FILAS_LISTAS = 300; // filas con formato preparado (Código como texto, Precio con decimales)

/** Las dos hojas de la plantilla (Catálogo e Instrucciones), para write-excel-file. */
export function hojasPlantilla() {
  const titulo = { fontWeight: "bold" as const, textColor: "#FFFFFF", backgroundColor: TURQUESA, alignVertical: "center" as const, height: 24 };
  const catalogo = [
    COLUMNAS_CATALOGO.map((t, i) => ({ value: t, ...titulo, align: i === 2 ? ("right" as const) : undefined })),
    // Código con formato de texto: así Excel no cambia "01-0078" ni le quita ceros.
    ...Array.from({ length: FILAS_LISTAS }, () => [
      { type: String, value: "", format: "@" },
      { type: String, value: "", format: "@" },
      { type: Number, value: undefined, format: "#,##0.00" },
    ]),
  ];

  const ejemplo = { backgroundColor: PANEL };
  const instrucciones = [
    [{ value: "Cómo llenar la plantilla del catálogo", fontWeight: "bold" as const, fontSize: 14, height: 26 }],
    [null],
    [{ value: "1. Escribe un producto por fila en la hoja «Catálogo», desde la fila 2." }],
    [{ value: "2. No cambies ni borres los títulos de la primera fila." }],
    [{ value: "3. Guarda el archivo como Excel (.xlsx) y súbelo en Catálogo › Importar Excel." }],
    [null],
    [{ value: "Columna", fontWeight: "bold" as const }, { value: "Qué poner", fontWeight: "bold" as const }, { value: "Ejemplo", fontWeight: "bold" as const }],
    [{ value: "Código", ...ejemplo }, { value: "El código del producto, igual que en PCGROUP. Sin espacios.", ...ejemplo, wrap: true }, { value: "01-0078", ...ejemplo }],
    [{ value: "Nombre" }, { value: "Cómo se llama el producto. Es lo que ve el vendedor en la caja.", wrap: true }, { value: "Pulsera permanente oro 18k" }],
    [{ value: "Precio", ...ejemplo }, { value: "Precio de venta en córdobas, solo el número. Para una regalía, escribe 0.", ...ejemplo, wrap: true }, { value: "950.00", ...ejemplo }],
    [null],
    [{ value: "Si un código ya está en la feria, se actualizan su nombre y su precio. Antes de guardar, el sistema muestra lo que va a importar y marca en rojo las filas con errores.", wrap: true, columnSpan: 3, height: 34 }],
  ];

  return [
    { sheet: "Catálogo", data: catalogo, columns: [{ width: 16 }, { width: 46 }, { width: 14 }], stickyRowsCount: 1 },
    { sheet: "Instrucciones", data: instrucciones, columns: [{ width: 14 }, { width: 58 }, { width: 28 }] },
  ];
}

export async function descargarPlantilla(): Promise<void> {
  const { default: escribirExcel } = await import("write-excel-file/browser");
  await escribirExcel(hojasPlantilla()).toFile("plantilla-catalogo-aguamarina.xlsx");
}

/** Lee el archivo: la hoja «Catálogo» si existe; si no, la primera con datos. */
export async function leerArchivoCatalogo(archivo: File): Promise<FilaCatalogo[]> {
  const { default: leerExcel } = await import("read-excel-file/browser");
  const hojas = await leerExcel(archivo);
  const elegida =
    hojas.find((h) => h.sheet.trim().toLowerCase() === "catálogo" || h.sheet.trim().toLowerCase() === "catalogo") ??
    hojas.find((h) => h.data.some((fila) => fila.some((c) => c !== null && c !== ""))) ??
    hojas[0];
  return elegida ? leerFilasCatalogo(elegida.data as Celda[][]) : [];
}
