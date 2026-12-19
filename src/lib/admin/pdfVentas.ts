// PDF del resumen de ventas, con el logo de la marca. Se arma en el navegador
// (jsPDF se carga solo al tocar "Exportar PDF") y se descarga como archivo.
import { tablaFactura, type Factura, type ModoDescuento } from "./facturar";

const TURQUESA_HONDO: [number, number, number] = [26, 116, 119]; // marca-700
const TINTA: [number, number, number] = [6, 42, 43];
const SUAVE: [number, number, number] = [96, 112, 112];
const LINEA: [number, number, number] = [221, 232, 232];
const PANEL: [number, number, number] = [242, 248, 248];
const ORO: [number, number, number] = [138, 106, 31]; // solo promociones, como en pantalla

/** El logo reducido a 600 px de ancho: a tamaño original pesaría más de 1 MB dentro del PDF. */
async function logoComoDataUrl(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = "/marca/logo.png";
    await img.decode();
    const lienzo = document.createElement("canvas");
    lienzo.width = 600;
    lienzo.height = Math.round((600 * img.naturalHeight) / img.naturalWidth);
    const ctx = lienzo.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL("image/png");
  } catch {
    return null;
  }
}

/** "Feria Navideña Galerías" → "feria-navidena-galerias" */
function paraArchivo(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

interface DatosPdf {
  factura: Factura;
  modo: ModoDescuento;
  feria: { nombre: string; lugar: string | null };
  /** Qué días cubre, ya en texto ("Todos los días con ventas" o la lista de fechas). */
  dias: string;
}

/** Arma el PDF y lo descarga. */
export async function exportarPdfVentas(datos: DatosPdf): Promise<void> {
  const doc = await crearPdfVentas({ ...datos, logo: await logoComoDataUrl(), ahora: new Date() });
  doc.save(`ventas-${paraArchivo(datos.feria.nombre) || "feria"}.pdf`);
}

/** El documento, sin tocar el navegador (así también se prueba fuera de él). */
export async function crearPdfVentas({ factura, modo, feria, dias, logo, ahora }: DatosPdf & { logo: string | null; ahora: Date }) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "letter", compress: true });
  const ancho = doc.internal.pageSize.getWidth();
  const margen = 16;

  let y = margen;
  if (logo) {
    const w = 48;
    doc.addImage(logo, "PNG", margen, y, w, (w * 302) / 1200);
    y += (w * 302) / 1200 + 8;
  } else {
    doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...TURQUESA_HONDO).text("AguaMarina", margen, y + 6);
    y += 14;
  }

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...TINTA).text("Resumen de ventas", margen, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(...TINTA).text(feria.nombre + (feria.lugar ? ` · ${feria.lugar}` : ""), margen, y);
  y += 5.5;
  doc.setFontSize(10).setTextColor(...SUAVE);
  const lineasDias = doc.splitTextToSize(dias, ancho - margen * 2) as string[];
  doc.text(lineasDias, margen, y);
  y += lineasDias.length * 4.5 + 4;

  const t = tablaFactura(factura, modo);
  const numericas = t.encabezado.length === 6 ? [2, 3, 4, 5] : [2, 3, 4];
  autoTable(doc, {
    startY: y,
    margin: { left: margen, right: margen, bottom: 18 },
    head: [t.encabezado],
    body: t.filas,
    foot: t.pie,
    showFoot: "lastPage",
    theme: "plain",
    styles: { font: "helvetica", fontSize: 9.5, textColor: TINTA, cellPadding: { top: 2.4, bottom: 2.4, left: 2.5, right: 2.5 }, lineColor: LINEA },
    headStyles: { fillColor: PANEL, textColor: SUAVE, fontStyle: "normal", fontSize: 8.5 },
    footStyles: { fillColor: PANEL, fontStyle: "bold", textColor: TINTA },
    bodyStyles: { lineWidth: { bottom: 0.2 } },
    columnStyles: {
      0: { fontStyle: "bold", textColor: TURQUESA_HONDO, cellWidth: 26 },
      ...Object.fromEntries(numericas.map((i) => [i, { halign: "right" as const, cellWidth: i === 2 ? 14 : 28 }])),
    },
    didParseCell: (d) => {
      if (String(d.cell.raw).startsWith("-C$")) d.cell.styles.textColor = ORO;
      if (d.section !== "body" && numericas.includes(d.column.index)) d.cell.styles.halign = "right";
      // El total final, más grande.
      if (d.section === "foot" && d.row.index === t.pie.length - 1 && d.column.index === t.encabezado.length - 1) d.cell.styles.fontSize = 11;
    },
  });

  // Pie de cada página: fecha de generación y número de página.
  const paginas = doc.getNumberOfPages();
  const generado = new Intl.DateTimeFormat("es-NI", { dateStyle: "long", timeStyle: "short", timeZone: "America/Managua" }).format(ahora);
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    const alto = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...SUAVE);
    doc.text(`Generado el ${generado}`, margen, alto - 9);
    doc.text(`Página ${i} de ${paginas}`, ancho - margen, alto - 9, { align: "right" });
  }

  return doc;
}
