import { Banknote, ChevronLeft, CreditCard, DollarSign, Landmark } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { tituloPagina, tituloSeccion } from "@/components/admin/clases";
import { ChipEstado, ChipPromo } from "@/components/admin/ui";
import type { DetalleDia, FilaFacturacion, FilaPromo } from "@/lib/admin/datos";
import { fechaLargaAdmin, hoyEnManagua, plural } from "@/lib/admin/formato";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";
import { ListaVentas } from "./ListaVentas";
import { PanelCaja } from "./PanelCaja";

/**
 * Un día de feria = una caja. A la izquierda lo vendido (total, métodos,
 * ventas, por producto); a la derecha, en la capa panel, la caja: abrirla,
 * cerrarla con el cuadre o reabrirla. Como la caja de venta: catálogo + ticket.
 */
export function VistaDia({ detalle, esHoy = false }: { detalle: DetalleDia; esHoy?: boolean }) {
  const { dia, feria, ventas, facturacion, promos } = detalle;
  const r = dia.resumen;

  // En la tablet vertical y el celular: título, la caja y luego lo vendido.
  // Desde lg: lo vendido a la izquierda y la caja fija a la derecha.
  return (
    <main className="mx-auto flex max-w-[1366px] flex-col lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0 px-4 pt-5 pb-5 md:px-6 lg:col-start-1 lg:row-start-1 lg:pb-0">
        <Link
          href={`/admin/ferias/${feria.id}`}
          className="presionable -ml-2 inline-flex h-12 items-center gap-1 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:bg-marca-50"
        >
          <ChevronLeft className="size-[18px]" aria-hidden />
          {feria.nombre}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className={tituloPagina}>{esHoy ? `Hoy, ${fechaLargaAdmin(dia.fecha).toLowerCase()}` : fechaLargaAdmin(dia.fecha)}</h1>
          <ChipEstado estado={dia.estado} />
        </div>
        {feria.lugar && <p className="mt-1 text-[0.9375rem] text-suave">{feria.lugar}</p>}
      </div>

      <aside
        aria-label="Caja del día"
        className="border-t border-linea bg-panel px-4 py-6 md:px-6 lg:sticky lg:top-16 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:overscroll-contain lg:border-t-0 lg:border-l lg:px-5 max-lg:border-b"
      >
        <PanelCaja detalle={detalle} hoy={hoyEnManagua()} />
      </aside>

      <div className="min-w-0 px-4 pt-7 pb-12 md:px-6 lg:col-start-1 lg:row-start-2 lg:pt-0">
        {/* Lo vendido: el total manda, los métodos debajo en una sola cinta. */}
        <section aria-labelledby="titulo-vendido" className="lg:mt-7">
          <h2 id="titulo-vendido" className="sr-only">
            Lo vendido
          </h2>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <p className="text-[0.9375rem] font-medium text-suave">Vendido</p>
              <p className="numeros mt-1 text-[2.75rem] leading-none font-semibold tracking-[-0.02em] text-texto">
                {formatoCordobas(r.total)}
              </p>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1 text-[0.9375rem] text-suave">
              <span className="numeros">{plural(r.ventasValidas, "venta", "ventas")}</span>
              {r.ventasAnuladas > 0 && <span className="numeros">· {plural(r.ventasAnuladas, "anulada", "anuladas")}</span>}
              {r.descuento > 0 && <ChipPromo>Descuentos {formatoCordobas(r.descuento)}</ChipPromo>}
            </p>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-linea bg-linea md:grid-cols-4">
            <Metodo icono={<Banknote />} nombre="Efectivo" valor={formatoCordobas(r.efectivo)} />
            <Metodo
              icono={<DollarSign />}
              nombre="Dólares"
              valor={formatoDolares(r.dolaresRecibidos)}
              nota={r.dolares > 0 ? `cubrió ${formatoCordobas(r.dolares)}` : undefined}
            />
            <Metodo icono={<CreditCard />} nombre="Tarjeta" valor={formatoCordobas(r.tarjeta)} />
            <Metodo icono={<Landmark />} nombre="Transferencia" valor={formatoCordobas(r.transferencia)} />
          </dl>
        </section>

        <section aria-labelledby="titulo-ventas" className="mt-10">
          <h2 id="titulo-ventas" className={tituloSeccion}>
            Ventas
          </h2>
          <ListaVentas ventas={ventas} puedeAnular={dia.estado === "abierto"} estado={dia.estado} />
        </section>

        {facturacion.length > 0 && (
          <section aria-labelledby="titulo-productos" className="mt-12">
            <h2 id="titulo-productos" className={tituloSeccion}>
              Por producto
            </h2>
            <p className="mt-1 text-[0.9375rem] text-suave">Sin ventas anuladas. Es la base de la lista para facturar.</p>
            <TablaFacturacion filas={facturacion} />
          </section>
        )}

        {promos.length > 0 && (
          <section aria-labelledby="titulo-promos" className="mt-12">
            <h2 id="titulo-promos" className={tituloSeccion}>
              Promociones aplicadas
            </h2>
            <TablaPromos filas={promos} />
          </section>
        )}
      </div>
    </main>
  );
}

function Metodo({ icono, nombre, valor, nota }: { icono: ReactNode; nombre: string; valor: string; nota?: string }) {
  return (
    <div className="bg-white px-4 py-4">
      <dt className="flex items-center gap-2 text-[0.8125rem] font-medium text-suave [&_svg]:size-4 [&_svg]:text-marca-700">
        {icono}
        {nombre}
      </dt>
      <dd className="numeros mt-1.5 text-[1.25rem] leading-tight font-semibold text-texto">{valor}</dd>
      {nota && <dd className="numeros mt-0.5 text-[0.8125rem] text-suave">{nota}</dd>}
    </div>
  );
}

export function TablaFacturacion({ filas }: { filas: FilaFacturacion[] }) {
  const total = filas.reduce((s, f) => s + f.total, 0);
  const piezas = filas.reduce((s, f) => s + f.cantidad, 0);
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-linea">
      <table className="w-full min-w-[560px] text-left text-[0.9375rem]">
        <thead className="bg-panel text-[0.8125rem] text-suave">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Código</th>
            <th scope="col" className="px-4 py-3 font-medium">Producto</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Precio</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Cant.</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Descuento</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-linea">
          {filas.map((f) => (
            <tr key={`${f.codigo}|${f.precioUnitario}`}>
              <td className="px-4 py-3 font-semibold tracking-[0.02em] whitespace-nowrap text-marca-700">{f.codigo}</td>
              <td className="px-4 py-3 text-texto">{f.nombre}</td>
              <td className="numeros px-4 py-3 text-right whitespace-nowrap text-suave">{formatoCordobas(f.precioUnitario)}</td>
              <td className="numeros px-4 py-3 text-right">{f.cantidad}</td>
              <td className={`numeros px-4 py-3 text-right whitespace-nowrap ${f.descuento ? "text-oro" : "text-suave"}`}>
                {f.descuento ? `−${formatoCordobas(f.descuento)}` : "—"}
              </td>
              <td className="numeros px-4 py-3 text-right font-semibold whitespace-nowrap">{formatoCordobas(f.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-linea bg-panel/60 font-semibold">
          <tr>
            <td className="px-4 py-3" colSpan={3}>
              Total
            </td>
            <td className="numeros px-4 py-3 text-right">{piezas}</td>
            <td />
            <td className="numeros px-4 py-3 text-right whitespace-nowrap">{formatoCordobas(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function TablaPromos({ filas }: { filas: FilaPromo[] }) {
  return (
    <ul className="mt-4 divide-y divide-linea rounded-2xl border border-linea">
      {filas.map((p) => (
        <li key={p.nombre} className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <ChipPromo>Promo</ChipPromo>
            <span className="truncate text-[0.9375rem] font-medium text-texto">{p.nombre}</span>
          </div>
          <div className="text-right">
            <p className="numeros text-[0.9375rem] font-semibold text-oro">−{formatoCordobas(p.descuento)}</p>
            <p className="numeros text-[0.8125rem] text-suave">{plural(p.ventas, "venta", "ventas")}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
