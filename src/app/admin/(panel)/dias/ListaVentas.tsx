"use client";
import { Banknote, ChevronDown, CreditCard, DollarSign, Landmark, LoaderCircle, Search } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { areaTexto, botonPeligro, botonPeligroTexto, botonTexto, campoFila } from "@/components/admin/clases";
import { Aviso, ChipPromo, Vacio } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { EstadoDia, PagoVenta, Venta } from "@/lib/admin/datos";
import { fechaHora, horaManagua } from "@/lib/admin/formato";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";
import { normalizar } from "@/lib/venta/textos";
import { anularVenta } from "../acciones/caja";

const ICONOS = { efectivo: Banknote, dolares: DollarSign, tarjeta: CreditCard, transferencia: Landmark } as const;
const NOMBRES = { efectivo: "Efectivo", dolares: "Dólares", tarjeta: "Tarjeta", transferencia: "Transferencia" } as const;

type Filtro = "todas" | "anuladas";

export function ListaVentas({ ventas, puedeAnular, estado }: { ventas: Venta[]; puedeAnular: boolean; estado: EstadoDia }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [busqueda, setBusqueda] = useState("");
  const anuladas = ventas.filter((v) => v.anulada).length;

  if (ventas.length === 0) {
    return (
      <div className="mt-4">
        <Vacio titulo={estado === "pendiente" ? "La caja todavía no se abrió" : "Todavía no hay ventas"}>
          {estado === "abierto"
            ? "Cada venta que registren en la tablet aparece aquí, con sus productos y pagos."
            : estado === "pendiente"
              ? "Cuando abras la caja, las ventas del día aparecerán aquí."
              : "Este día se cerró sin ventas."}
        </Vacio>
      </div>
    );
  }

  const q = normalizar(busqueda.replace(/^#/, ""));
  const visibles = ventas.filter((v) => {
    if (filtro === "anuladas" && !v.anulada) return false;
    if (!q) return true;
    return (
      String(v.numero) === q ||
      normalizar(v.vendedor).includes(q) ||
      v.lineas.some((l) => normalizar(l.codigo).includes(q) || normalizar(l.nombre).includes(q))
    );
  });

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-suave" aria-hidden />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por #, código o vendedor"
            aria-label="Buscar ventas"
            className={`${campoFila} bg-panel pl-10 focus:bg-white`}
          />
        </div>
        {anuladas > 0 && (
          <div className="flex rounded-xl bg-panel p-1" role="group" aria-label="Filtrar ventas">
            {(["todas", "anuladas"] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filtro === f}
                onClick={() => setFiltro(f)}
                className={`presionable h-10 rounded-lg px-3 text-[0.875rem] font-semibold ${
                  filtro === f ? "bg-white text-texto ring-1 ring-linea" : "text-suave hover:text-texto"
                }`}
              >
                {f === "todas" ? `Todas (${ventas.length})` : `Anuladas (${anuladas})`}
              </button>
            ))}
          </div>
        )}
      </div>

      {visibles.length === 0 ? (
        <p className="mt-4 rounded-xl bg-panel px-4 py-6 text-center text-[0.9375rem] text-suave">Ninguna venta coincide.</p>
      ) : (
        <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
          {visibles.map((v) => (
            <FilaVenta
              key={v.id}
              venta={v}
              abierta={abierta === v.id}
              onAlternar={() => setAbierta((a) => (a === v.id ? null : v.id))}
              puedeAnular={puedeAnular}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function resumenProductos(v: Venta) {
  const piezas = v.lineas.reduce((s, l) => s + l.cantidad, 0);
  const nombres = v.lineas.map((l) => (l.cantidad > 1 ? `${l.cantidad}× ${l.nombre}` : l.nombre));
  return { piezas, texto: nombres.join(", ") };
}

function FilaVenta({ venta: v, abierta, onAlternar, puedeAnular }: { venta: Venta; abierta: boolean; onAlternar: () => void; puedeAnular: boolean }) {
  const idDetalle = useId();
  const { piezas, texto } = resumenProductos(v);
  const metodos = [...new Set(v.pagos.map((p) => p.metodo))];

  return (
    <li className={v.anulada ? "bg-panel/50" : ""}>
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierta}
        aria-controls={idDetalle}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-marca-50/60 md:gap-4"
      >
        <span className="numeros w-12 shrink-0 text-[1.0625rem] font-semibold text-texto">#{v.numero}</span>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-[0.9375rem] font-medium ${v.anulada ? "text-suave" : "text-texto"}`}>{texto}</span>
          <span className="mt-0.5 flex items-center gap-2 text-[0.8125rem] text-suave">
            <span className="numeros">{horaManagua(v.creadoEn)}</span>
            <span aria-hidden>·</span>
            <span className="truncate">{v.vendedor}</span>
            <span aria-hidden>·</span>
            <span className="numeros whitespace-nowrap">{piezas === 1 ? "1 pieza" : `${piezas} piezas`}</span>
          </span>
        </span>
        <span className="hidden shrink-0 items-center gap-1.5 text-marca-700 sm:flex" aria-label={metodos.length ? metodos.map((m) => NOMBRES[m]).join(" y ") : "Regalía"}>
          {metodos.length === 0 && <span className="rounded-full bg-marca-50 px-2 py-0.5 text-[0.75rem] font-semibold text-marca-800">Regalía</span>}
          {metodos.map((m) => {
            const I = ICONOS[m];
            return <I key={m} className="size-[18px]" aria-hidden />;
          })}
        </span>
        <span className="shrink-0 text-right">
          <span className={`numeros block text-[1.0625rem] font-semibold ${v.anulada ? "text-suave line-through" : "text-texto"}`}>
            {formatoCordobas(v.total)}
          </span>
          {v.anulada ? (
            <span className="etiqueta text-error">Anulada</span>
          ) : v.descuento > 0 ? (
            <span className="numeros text-[0.8125rem] font-semibold text-oro">−{formatoCordobas(v.descuento)}</span>
          ) : null}
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-suave transition-transform duration-200 ease-[var(--ease-salida)] ${abierta ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {abierta && (
        <div id={idDetalle} className="border-t border-linea bg-white px-4 pt-4 pb-5 md:pl-[4.75rem]">
          <DetalleVenta venta={v} puedeAnular={puedeAnular} />
        </div>
      )}
    </li>
  );
}

function DetalleVenta({ venta: v, puedeAnular }: { venta: Venta; puedeAnular: boolean }) {
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div>
        <p className="text-[0.8125rem] font-medium text-suave">Productos</p>
        <ul className="mt-2 space-y-2.5">
          {v.lineas.map((l) => (
            <li key={l.codigo} className="flex items-start justify-between gap-3 text-[0.9375rem]">
              <div className="min-w-0">
                <p className="text-texto">{l.nombre}</p>
                <p className="numeros text-[0.8125rem] text-suave">
                  <span className="font-semibold tracking-[0.02em] text-marca-700">{l.codigo}</span> · {l.cantidad} × {formatoCordobas(l.precioUnitario)}
                </p>
                {l.descuento > 0 && (
                  <span className="mt-1 inline-flex">
                    <ChipPromo>
                      {l.promocion} · −{formatoCordobas(l.descuento)}
                    </ChipPromo>
                  </span>
                )}
              </div>
              <p className="numeros shrink-0 font-semibold">{formatoCordobas(l.total)}</p>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="text-[0.8125rem] font-medium text-suave">Pagos</p>
        {v.pagos.length === 0 ? (
          <p className="mt-2 text-[0.9375rem] text-texto">Regalía: no se cobró nada.</p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {v.pagos.map((p, i) => (
              <Pago key={i} pago={p} />
            ))}
          </ul>
        )}
      </div>

      <div className="md:col-span-2">
        {v.anulada ? (
          <div className="rounded-xl bg-error-fondo px-4 py-3 text-[0.9375rem] leading-snug text-error">
            <p className="font-semibold">Anulada{v.anuladaEn ? ` el ${fechaHora(v.anuladaEn)}` : ""}{v.anuladaPor ? ` por ${v.anuladaPor}` : ""}</p>
            <p className="mt-0.5">{v.motivoAnulacion}</p>
          </div>
        ) : puedeAnular ? (
          <Anular venta={v} />
        ) : (
          <p className="text-[0.875rem] text-suave">Para anular una venta de un día cerrado, primero reabre la caja de ese día.</p>
        )}
      </div>
    </div>
  );
}

function Pago({ pago: p }: { pago: PagoVenta }) {
  const I = ICONOS[p.metodo];
  let detalle = "";
  if (p.metodo === "efectivo" && p.efectivoRecibido != null) {
    detalle = `Recibió ${formatoCordobas(p.efectivoRecibido)}${p.cambio ? ` · cambio ${formatoCordobas(p.cambio)}` : ""}`;
  } else if (p.metodo === "dolares" && p.dolaresRecibidos != null) {
    detalle = `Recibió ${formatoDolares(p.dolaresRecibidos)} a ${p.tasaDolar}${p.cambio ? ` · cambio ${formatoCordobas(p.cambio)}` : ""}`;
  } else if (p.metodo === "tarjeta") {
    detalle = `Terminada en ${p.ultimos4}`;
  } else if (p.metodo === "transferencia") {
    detalle = `Referencia ${p.referencia}`;
  }
  return (
    <li className="flex items-start justify-between gap-3 text-[0.9375rem]">
      <div className="flex min-w-0 gap-2.5">
        <I className="mt-0.5 size-[18px] shrink-0 text-marca-700" aria-hidden />
        <div className="min-w-0">
          <p className="text-texto">{NOMBRES[p.metodo]}</p>
          <p className="numeros text-[0.8125rem] break-words text-suave">{detalle}</p>
        </div>
      </div>
      <p className="numeros shrink-0 font-semibold">{formatoCordobas(p.monto)}</p>
    </li>
  );
}

function Anular({ venta }: { venta: Venta }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const idCampo = useId();

  if (!abierto) {
    return (
      <button type="button" className={`${botonPeligroTexto} -ml-3`} onClick={() => setAbierto(true)}>
        Anular esta venta
      </button>
    );
  }

  const anular = () => {
    if (motivo.trim().length < 5) return setError("Escribe el motivo (al menos 5 caracteres).");
    setError(null);
    iniciar(async () => {
      const r = await anularVenta(venta.id, motivo);
      if (!r.ok) setError(r.mensaje);
      else toast.success(`Venta #${venta.numero} anulada.`);
    });
  };

  return (
    <form
      className="max-w-lg space-y-3 rounded-2xl border border-error/30 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        anular();
      }}
    >
      <p className="text-[0.9375rem] leading-snug text-texto">
        La venta queda registrada como anulada y deja de contar en los totales y en el cuadre. No se puede deshacer.
      </p>
      <div className="space-y-2">
        <EtiquetaCampo htmlFor={idCampo}>Motivo</EtiquetaCampo>
        <textarea
          id={idCampo}
          autoFocus
          className={areaTexto}
          value={motivo}
          maxLength={300}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Por ejemplo: se cobró dos veces"
        />
      </div>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botonPeligro}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Anular venta #{venta.numero}
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
