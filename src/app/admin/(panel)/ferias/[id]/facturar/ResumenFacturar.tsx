"use client";
import { Check, ClipboardCopy, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { botonBorde, botonPrimario } from "@/components/admin/clases";
import { Segmentado } from "@/components/admin/Segmentado";
import { Aviso, ChipPromo, Vacio } from "@/components/admin/ui";
import type { EstadoDia } from "@/lib/admin/datos";
import { armarFactura, textoParaCopiar, type FilaFacturaDia, type ModoDescuento } from "@/lib/admin/facturar";
import { fechaCorta, fechaLargaAdmin, plural } from "@/lib/admin/formato";
import { formatoCordobas } from "@/lib/dinero";

type Dia = { id: string; fecha: string; estado: EstadoDia };

/**
 * Lo vendido en la feria, listo para pasarlo a PCGROUP en UNA factura:
 * una línea por producto, sin ventas anuladas. Se copia para Excel o se imprime.
 */
export function ResumenFacturar({ dias, filas }: { dias: Dia[]; filas: FilaFacturaDia[] }) {
  const conVentas = new Set(filas.map((f) => f.diaId));
  const [elegidos, setElegidos] = useState<Set<string>>(() => new Set(dias.filter((d) => conVentas.has(d.id)).map((d) => d.id)));
  const [modo, setModo] = useState<ModoDescuento>("por_linea");
  const [copiado, setCopiado] = useState(false);

  const factura = armarFactura(filas, elegidos);
  const abiertos = dias.filter((d) => elegidos.has(d.id) && d.estado === "abierto");
  // Sin promociones en los días elegidos, las dos formas dan lo mismo.
  const modoEfectivo: ModoDescuento = factura.descuento > 0 ? modo : "por_linea";
  const alFinal = modoEfectivo === "al_final";

  if (conVentas.size === 0) {
    return <Vacio titulo="Todavía no hay ventas en esta feria">Cuando se registren ventas, aquí aparece el resumen para facturar.</Vacio>;
  }

  const alternar = (id: string) =>
    setElegidos((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });

  const copiar = async () => {
    const texto = textoParaCopiar(factura, modoEfectivo);
    const ok = await copiarAlPortapapeles(texto);
    if (!ok) return toast.error("No se pudo copiar. Selecciona la tabla y cópiala a mano.");
    setCopiado(true);
    toast.success("Copiado. Pégalo en Excel o en PCGROUP.");
    setTimeout(() => setCopiado(false), 2000);
  };

  const elegidosOrdenados = dias.filter((d) => elegidos.has(d.id));

  return (
    <div>
      <div className="print:hidden">
        <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-suave">
          Todo lo vendido junto, una línea por producto y sin las ventas anuladas. Así se pasa a PCGROUP en una sola factura.
        </p>

        <fieldset className="mt-5">
          <legend className="etiqueta text-suave">Días</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {dias.map((d) => {
              const activo = elegidos.has(d.id);
              const sinVentas = !conVentas.has(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={activo}
                  disabled={sinVentas}
                  onClick={() => alternar(d.id)}
                  className={`presionable inline-flex h-12 items-center gap-1.5 rounded-xl border px-3.5 text-[0.9375rem] font-medium disabled:cursor-not-allowed disabled:opacity-45 ${
                    activo ? "border-marca-700 bg-marca-50 font-semibold text-texto" : "border-linea bg-white text-suave hover:border-marca hover:text-texto"
                  }`}
                >
                  {activo && <Check className="size-4 text-marca-700" aria-hidden />}
                  {fechaCorta(d.fecha)}
                  {d.estado === "abierto" && <span className="text-[0.8125rem] font-semibold text-marca-700">· abierta</span>}
                </button>
              );
            })}
          </div>
        </fieldset>

        {factura.descuento > 0 && (
          <div className="mt-5">
            <p className="etiqueta text-suave">Promociones en la factura</p>
            <div className="mt-2">
              <Segmentado
                etiquetaGrupo="Cómo poner las promociones"
                valor={modo}
                onCambio={setModo}
                opciones={[
                  { valor: "por_linea", texto: "Descuento en cada producto" },
                  { valor: "al_final", texto: "Un descuento al final" },
                ]}
              />
            </div>
          </div>
        )}

        {abiertos.length > 0 && (
          <div className="mt-5">
            <Aviso tono="info">
              {abiertos.length === 1 ? `La caja del ${fechaCorta(abiertos[0].fecha)} sigue abierta` : "Hay cajas abiertas"}: puede haber más ventas. Factura
              cuando estén cerradas.
            </Aviso>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className={botonPrimario} onClick={copiar} disabled={factura.lineas.length === 0}>
            {copiado ? <Check className="size-5" aria-hidden /> : <ClipboardCopy className="size-5" aria-hidden />}
            {copiado ? "Copiado" : "Copiar para Excel"}
          </button>
          <button type="button" className={`${botonBorde} h-14 px-5`} onClick={() => window.print()} disabled={factura.lineas.length === 0}>
            <Printer className="size-5" aria-hidden />
            Imprimir
          </button>
        </div>
      </div>

      {/* Al imprimir solo sale esto: qué días cubre y la tabla. */}
      <p className="hidden text-[0.9375rem] print:block">
        Resumen para facturar ·{" "}
        {elegidosOrdenados.length === dias.length ? "todos los días" : elegidosOrdenados.map((d) => fechaLargaAdmin(d.fecha)).join(", ")}
      </p>

      {factura.lineas.length === 0 ? (
        <div className="mt-6">
          <Vacio titulo="Elige al menos un día con ventas" />
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-linea print:mt-3 print:overflow-visible print:rounded-none print:border-0">
          <table className="w-full min-w-[640px] text-left text-[0.9375rem] print:min-w-0 print:text-[0.8125rem]">
            <thead className="bg-panel text-[0.8125rem] text-suave print:bg-transparent">
              <tr className="border-b border-linea">
                <th scope="col" className="px-4 py-3 font-medium">Código</th>
                <th scope="col" className="px-4 py-3 font-medium">Descripción</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Cant.</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Precio</th>
                {alFinal ? (
                  <th scope="col" className="px-4 py-3 text-right font-medium">Importe</th>
                ) : (
                  <>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Descuento</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {factura.lineas.map((l) => (
                <tr key={`${l.codigo}|${l.precioUnitario}`}>
                  <td className="px-4 py-2.5 font-semibold whitespace-nowrap text-marca-700 print:text-texto">{l.codigo}</td>
                  <td className="px-4 py-2.5 text-texto">{l.nombre}</td>
                  <td className="numeros px-4 py-2.5 text-right font-semibold">{l.cantidad}</td>
                  <td className="numeros px-4 py-2.5 text-right whitespace-nowrap">{formatoCordobas(l.precioUnitario)}</td>
                  {alFinal ? (
                    <td className="numeros px-4 py-2.5 text-right font-semibold whitespace-nowrap">{formatoCordobas(l.importe)}</td>
                  ) : (
                    <>
                      <td className="numeros px-4 py-2.5 text-right whitespace-nowrap">
                        {l.descuento ? <span className="text-oro">−{formatoCordobas(l.descuento)}</span> : <span className="text-suave">—</span>}
                      </td>
                      <td className="numeros px-4 py-2.5 text-right font-semibold whitespace-nowrap">{formatoCordobas(l.total)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-linea">
              {alFinal && (
                <>
                  <tr>
                    <td />
                    <th scope="row" className="px-4 py-2.5 font-medium text-suave">Subtotal</th>
                    <td className="numeros px-4 py-2.5 text-right">{factura.piezas}</td>
                    <td />
                    <td className="numeros px-4 py-2.5 text-right whitespace-nowrap">{formatoCordobas(factura.importe)}</td>
                  </tr>
                  <tr>
                    <td />
                    <th scope="row" className="px-4 py-2.5 font-medium text-suave">
                      <span className="inline-flex items-center gap-2">
                        Descuento <ChipPromo>Promociones</ChipPromo>
                      </span>
                    </th>
                    <td />
                    <td />
                    <td className="numeros px-4 py-2.5 text-right whitespace-nowrap text-oro">−{formatoCordobas(factura.descuento)}</td>
                  </tr>
                </>
              )}
              <tr className="bg-panel print:bg-transparent">
                <td />
                <th scope="row" className="px-4 py-3 text-[1rem] font-semibold text-texto">Total a facturar</th>
                <td className="numeros px-4 py-3 text-right font-semibold">{alFinal ? "" : factura.piezas}</td>
                <td />
                {!alFinal && (
                  <td className="numeros px-4 py-3 text-right whitespace-nowrap text-oro">
                    {factura.descuento ? `−${formatoCordobas(factura.descuento)}` : ""}
                  </td>
                )}
                <td className="numeros px-4 py-3 text-right text-[1.125rem] font-semibold whitespace-nowrap text-texto">{formatoCordobas(factura.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="mt-3 text-[0.8125rem] text-suave print:hidden">
        {plural(factura.lineas.length, "línea", "líneas")} · {plural(factura.piezas, "pieza", "piezas")}
        {factura.lineas.some((l, i, a) => i > 0 && a[i - 1].codigo === l.codigo) && " · un producto aparece dos veces porque cambió de precio durante la feria"}
      </p>
    </div>
  );
}

/** Copia con la API moderna y, si no está (http en la red local), con el método viejo. */
async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // sigue con el método viejo
  }
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}
