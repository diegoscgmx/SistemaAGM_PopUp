import { tituloPagina, tituloSeccion } from "@/components/admin/clases";
import { ChipEstado, ChipPromo, EnlaceVolver } from "@/components/admin/ui";
import { CintaMetodos } from "@/components/MetodosPago";
import type { DetalleDia, FilaFacturacion, FilaPromo } from "@/lib/admin/datos";
import { fechaLargaAdmin, hoyEnManagua, plural } from "@/lib/admin/formato";
import { formatoCordobas } from "@/lib/dinero";
import { ListaVentas } from "./ListaVentas";
import { PanelCaja } from "./PanelCaja";

export function VistaDia({ detalle, esHoy = false }: { detalle: DetalleDia; esHoy?: boolean }) {
  const { dia, feria, ventas, facturacion, promos } = detalle;
  const r = dia.resumen;

  // En el celular la caja va antes que las ventas: al abrir o cerrar el día es
  // lo que se viene a hacer, y no debe quedar debajo de cien ventas.
  return (
    <main className="mx-auto flex max-w-[1366px] flex-col lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0 px-4 pt-5 pb-5 md:px-6 lg:col-start-1 lg:row-start-1 lg:pb-0">
        <EnlaceVolver href={`/admin/ferias/${feria.id}`}>{feria.nombre}</EnlaceVolver>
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

          <CintaMetodos totales={r} />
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

function TablaFacturacion({ filas }: { filas: FilaFacturacion[] }) {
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

function TablaPromos({ filas }: { filas: FilaPromo[] }) {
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
