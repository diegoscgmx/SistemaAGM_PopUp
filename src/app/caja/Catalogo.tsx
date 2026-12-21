"use client";
import { Search, X } from "lucide-react";
import { memo, useDeferredValue, useMemo, useRef, useState } from "react";
import { formatoCordobas } from "@/lib/dinero";
import type { AvisoPromocion, ProductoCatalogo, Promocion } from "@/lib/venta/calculo";
import { normalizar } from "@/lib/texto";
import { etiquetaPromo } from "@/lib/venta/textos";

interface Props {
  catalogo: ProductoCatalogo[];
  promoDe: Map<string, Promocion>;
  enCarrito: Map<string, number>;
  avisos: AvisoPromocion[];
  onAgregar: (productoId: string) => void;
}

type Indice = { p: ProductoCatalogo; codigo: string; nombre: string }[];

function buscar(indice: Indice, texto: string): ProductoCatalogo[] {
  const q = normalizar(texto);
  if (!q) return indice.map((i) => i.p);
  const palabras = q.split(/\s+/);
  // Primero los que empiezan con el código tecleado, luego los demás.
  const porCodigo: ProductoCatalogo[] = [];
  const resto: ProductoCatalogo[] = [];
  for (const { p, codigo, nombre } of indice) {
    if (codigo.startsWith(q)) porCodigo.push(p);
    else if (codigo.includes(q) || palabras.every((w) => nombre.includes(w))) resto.push(p);
  }
  return [...porCodigo, ...resto];
}

// memo: mientras se cobra, cada tecla en un monto vuelve a pintar la caja, y
// sin esto también se repintarían cientos de productos que no cambiaron.
export const Catalogo = memo(function Catalogo({ catalogo, promoDe, enCarrito, avisos, onAgregar }: Props) {
  const [busqueda, setBusqueda] = useState("");
  const consulta = useDeferredValue(busqueda);
  const campo = useRef<HTMLInputElement>(null);

  const indice = useMemo(
    () => catalogo.map((p) => ({ p, codigo: normalizar(p.codigo), nombre: normalizar(p.nombre) })),
    [catalogo],
  );
  const resultados = useMemo(() => buscar(indice, consulta), [indice, consulta]);
  const avisoDe = useMemo(() => new Map(avisos.map((a) => [a.promocion.id, a])), [avisos]);

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Catálogo">
      <div className="px-4 pt-4 md:px-6 md:pt-5">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            // Enter con un solo resultado: lo agrega y limpia (flujo rápido por código).
            // Se busca con lo escrito ahora: la lista en pantalla puede ir una tecla atrás.
            const encontrados = buscar(indice, busqueda);
            if (encontrados.length === 1 && busqueda.trim()) {
              onAgregar(encontrados[0].id);
              setBusqueda("");
            }
          }}
          className="relative"
        >
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-suave"
            aria-hidden
          />
          <input
            ref={campo}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Buscar por código o nombre"
            aria-label="Buscar producto por código o nombre"
            className="h-14 w-full rounded-2xl border border-linea bg-panel pr-14 pl-12 text-[1.0625rem] text-texto outline-none transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-suave focus:border-marca-700 focus:bg-white focus:ring-4 focus:ring-marca-100 [&::-webkit-search-cancel-button]:hidden"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                campo.current?.focus();
              }}
              aria-label="Borrar búsqueda"
              className="presionable absolute top-1/2 right-2 grid size-12 -translate-y-1/2 place-items-center rounded-xl text-suave hover:bg-marca-50 hover:text-texto"
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </form>
        <p className="mt-3 mb-1 text-[0.8125rem] text-suave" aria-live="polite">
          {consulta
            ? `${resultados.length} ${resultados.length === 1 ? "producto" : "productos"}`
            : `${catalogo.length} productos en esta feria`}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-6 md:px-6">
        {catalogo.length === 0 ? (
          <Vacio titulo="Esta feria no tiene productos cargados">
            La administradora debe cargar el catálogo de la feria antes de vender.
          </Vacio>
        ) : resultados.length === 0 ? (
          <Vacio titulo={`Nada coincide con «${consulta}»`}>
            Prueba con el código completo (por ejemplo 01-0078) o con una palabra del nombre.
          </Vacio>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(164px,1fr))] gap-3">
            {resultados.map((p) => {
              const promo = promoDe.get(p.id);
              const cantidad = enCarrito.get(p.id) ?? 0;
              const aviso = promo ? avisoDe.get(promo.id) : undefined;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onAgregar(p.id)}
                    aria-label={`Agregar ${p.nombre}, ${p.precioCentavos === 0 ? "regalía" : formatoCordobas(p.precioCentavos)}${cantidad ? `. En el ticket: ${cantidad}` : ""}`}
                    className={`presionable relative flex h-full min-h-[128px] w-full flex-col rounded-2xl border p-4 text-left ${
                      cantidad
                        ? "border-marca bg-marca-50 ring-1 ring-marca"
                        : "border-linea bg-white hover:border-marca-200 hover:bg-marca-50/50"
                    }`}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="numeros text-[0.8125rem] font-semibold tracking-[0.04em] text-marca-700">
                        {p.codigo}
                      </span>
                      {cantidad > 0 && (
                        <span
                          aria-hidden
                          className="numeros -mt-1 -mr-1 grid h-7 min-w-7 place-items-center rounded-full bg-marca-700 px-2 text-[0.8125rem] font-semibold text-white"
                        >
                          {cantidad}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 line-clamp-3 text-[0.9375rem] leading-snug font-medium text-texto">
                      {p.nombre}
                    </span>
                    <span className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1.5 pt-3">
                      {p.precioCentavos === 0 ? (
                        <span className="rounded-full bg-marca-50 px-2.5 py-0.5 text-[0.8125rem] font-semibold text-marca-800">Regalía</span>
                      ) : (
                        <span className="numeros text-[1.0625rem] font-semibold text-texto">
                          {formatoCordobas(p.precioCentavos, { corto: true })}
                        </span>
                      )}
                      {promo && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[0.75rem] font-semibold ${
                            aviso
                              ? "border-oro bg-oro text-white"
                              : "border-oro-linea bg-oro-fondo text-oro"
                          }`}
                        >
                          {aviso && aviso.faltan === 1 ? "¡La siguiente gratis!" : etiquetaPromo(promo)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
});

function Vacio({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <p className="text-lg font-semibold text-texto">{titulo}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-suave">{children}</p>
    </div>
  );
}
