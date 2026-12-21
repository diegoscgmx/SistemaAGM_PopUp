"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CircleCheck, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { formatoCordobas } from "@/lib/dinero";
import { crearClienteNavegador } from "@/lib/supabase/cliente";
import {
  calcularVenta,
  diferenciaDeLineas,
  evaluarPagos,
  repartirPagos,
  promocionDe,
  type ProductoCatalogo,
  type Promocion,
} from "@/lib/venta/calculo";
import { useCarritos } from "@/lib/venta/carritos";
import type { DiaAbierto, Sesion } from "@/lib/venta/datos";
import { BarraSuperior } from "./BarraSuperior";
import { Catalogo } from "./Catalogo";
import { Cobro } from "./Cobro";
import { Ticket } from "./Ticket";

interface Props {
  /** Pantalla de demostración: no llama a la base de datos. */
  demo?: boolean;
  sesion: Sesion;
  dia: DiaAbierto;
  catalogo: ProductoCatalogo[];
  promociones: Promocion[];
  tasaDolar: number;
}

interface VentaRegistrada {
  carritoId: string;
  numero: number;
  totalCentavos: number;
  cambioCentavos: number;
  /** Algo que hay que atender antes del siguiente cliente. */
  aviso?: string;
}

/** Con la señal colgada no se espera para siempre: reintentar es seguro. */
const ESPERA_MAXIMA_MS = 20_000;

type Modo = "ticket" | "cobro";

export function Caja({ demo = false, sesion, dia, catalogo, promociones, tasaDolar }: Props) {
  const router = useRouter();
  const reducir = useReducedMotion();
  const { carritos, activo, despachar } = useCarritos(`agm:carritos:${sesion.id}:${dia.id}`);
  const [modos, setModos] = useState<Record<string, Modo>>({});
  const [registrada, setRegistrada] = useState<VentaRegistrada | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);
  const [porDescartar, setPorDescartar] = useState<string | null>(null);

  const mapa = useMemo(() => new Map(catalogo.map((p) => [p.id, p])), [catalogo]);
  const promoDe = useMemo(() => {
    const m = new Map<string, Promocion>();
    for (const p of catalogo) {
      const promo = promocionDe(p.id, dia.id, promociones);
      if (promo) m.set(p.id, promo);
    }
    return m;
  }, [catalogo, dia.id, promociones]);

  const venta = useMemo(
    () => calcularVenta(activo.lineas, mapa, promociones, dia.id),
    [activo.lineas, mapa, promociones, dia.id],
  );
  const enCarrito = useMemo(() => new Map(activo.lineas.map((l) => [l.productoId, l.cantidad])), [activo.lineas]);
  const modo: Modo = venta.lineas.length === 0 ? "ticket" : (modos[activo.id] ?? "ticket");

  // El botón "descartar" se arrepiente solo si no se confirma pronto.
  useEffect(() => {
    if (!porDescartar) return;
    const t = setTimeout(() => setPorDescartar(null), 3000);
    return () => clearTimeout(t);
  }, [porDescartar]);

  const cambiarModo = useCallback(
    (m: Modo) => {
      setErrorCobro(null);
      setModos((prev) => ({ ...prev, [activo.id]: m }));
    },
    [activo.id],
  );

  // Estable para que el catálogo (memo) no se repinte con cada tecla del cobro.
  const agregarProducto = useCallback(
    (id: string) => {
      // Mientras se registra, el ticket no puede cambiar: se perdería al cerrarse.
      if (enviando) return void toast.info("Espera: se está registrando la venta.");
      // Tocar un producto con la confirmación en pantalla empieza la siguiente venta.
      setRegistrada(null);
      despachar({ tipo: "agregar", productoId: id });
      cambiarModo("ticket");
    },
    [enviando, despachar, cambiarModo],
  );

  async function registrar() {
    // Solo regalías (total C$0): se registra sin pagos.
    const soloRegalias = venta.totalCentavos === 0 && venta.lineas.length > 0;
    const { pagos } = soloRegalias ? { pagos: [] } : repartirPagos(venta.totalCentavos, activo.pagos, tasaDolar);
    const estado = soloRegalias ? { listo: true, cambioCentavos: 0 } : evaluarPagos(venta.totalCentavos, pagos);
    if (!estado.listo || enviando) return;
    setEnviando(true);
    setErrorCobro(null);
    if (demo) {
      await new Promise((r) => setTimeout(r, 600));
      setEnviando(false);
      despachar({ tipo: "cerrar", id: activo.id });
      setRegistrada({ carritoId: activo.id, numero: 12, totalCentavos: venta.totalCentavos, cambioCentavos: estado.cambioCentavos });
      return;
    }
    const supabase = crearClienteNavegador();
    const lineasEnviadas = venta.lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad }));
    const { data, error } = await supabase.rpc("registrar_venta", {
      p_feria_dia_id: dia.id,
      p_clave: activo.id,
      p_lineas: lineasEnviadas.map((l) => ({ feria_producto_id: l.productoId, cantidad: l.cantidad })),
      p_pagos: pagos.map((p) =>
        p.metodo === "efectivo"
          ? { metodo: p.metodo, monto_centavos: p.montoCentavos, efectivo_recibido_centavos: p.recibidoCentavos }
          : p.metodo === "dolares"
            ? { metodo: p.metodo, monto_centavos: p.montoCentavos, dolares_recibidos_centavos: p.dolaresCentavos, tasa_dolar: tasaDolar }
            : p.metodo === "tarjeta"
            ? { metodo: p.metodo, monto_centavos: p.montoCentavos, tarjeta_ultimos4: p.ultimos4 }
            : { metodo: p.metodo, monto_centavos: p.montoCentavos, referencia: p.referencia?.trim() },
      ),
      p_total_esperado: venta.totalCentavos,
    }).abortSignal(AbortSignal.timeout(ESPERA_MAXIMA_MS));
    setEnviando(false);

    if (error) {
      if (error.hint === "TOTAL_DISTINTO") {
        setErrorCobro("Cambió un precio o una promoción. Actualizamos el catálogo: revisa el total antes de cobrar.");
        cambiarModo("ticket");
        despachar({ tipo: "pagosLimpiar" });
        router.refresh();
      } else if (error.hint === "TASA_DISTINTA") {
        setErrorCobro("La administradora cambió la tasa del dólar. Actualizamos la tasa: revisa el cambio y registra otra vez.");
        router.refresh();
      } else if (error.message.includes("no está abierto")) {
        setErrorCobro("La caja de este día ya se cerró. No se registró la venta.");
        router.refresh();
      } else if (error.message.includes("no pertenecen al catálogo")) {
        setErrorCobro("Un producto ya no está en el catálogo. Actualizamos la lista: revisa el ticket antes de cobrar.");
        cambiarModo("ticket");
        despachar({ tipo: "pagosLimpiar" });
        router.refresh();
      } else if (error.code === "42501" || error.code === "PGRST301") {
        setErrorCobro("Tu sesión ya no es válida. No se registró la venta.");
        router.refresh();
      } else if (!error.code || error.message.toLowerCase().includes("fetch")) {
        setErrorCobro("Sin conexión: no sabemos si la venta se guardó. Revisa la señal y toca Registrar otra vez; no se duplicará.");
      } else {
        setErrorCobro(`No se registró la venta: ${error.message}`);
      }
      return;
    }

    const r = data as {
      numero: number;
      total_centavos: number;
      cambio_centavos: number | null;
      repetida: boolean;
      lineas?: { feria_producto_id: string; cantidad: number }[];
    };
    // Si un intento anterior sí llegó, la base devuelve ESA venta, que puede no
    // incluir lo que se agregó al ticket después.
    const guardadas = r.lineas?.map((l) => ({ productoId: l.feria_producto_id, cantidad: l.cantidad }));
    const { sinRegistrar, guardadoDeMas } = diferenciaDeLineas(lineasEnviadas, guardadas ?? lineasEnviadas);

    // El carrito se cierra al instante: aunque se recargue la página, no queda nada por cobrar dos veces.
    if (sinRegistrar.length > 0) despachar({ tipo: "dejarPendiente", id: activo.id, lineas: sinRegistrar });
    else despachar({ tipo: "cerrar", id: activo.id });

    const avisos: string[] = [];
    if (sinRegistrar.length > 0) avisos.push("En el ticket quedó lo que se agregó después y falta cobrar.");
    if (guardadoDeMas) avisos.push(`La venta #${r.numero} incluye productos que quitaste: pide a la administradora que la anule.`);
    setRegistrada({
      carritoId: activo.id,
      numero: r.numero,
      totalCentavos: Number(r.total_centavos),
      cambioCentavos: Number(r.cambio_centavos ?? 0),
      aviso: avisos.join(" ") || undefined,
    });
    if (r.repetida) toast.info("Esta venta ya se había guardado, con el pago del primer intento. No se duplicó.");
  }

  const panelTransicion = {
    initial: { opacity: 0, x: reducir ? 0 : 20, filter: "blur(3px)" },
    animate: { opacity: 1, x: 0, filter: "blur(0px)" },
    exit: { opacity: 0, x: reducir ? 0 : -12, filter: "blur(3px)", transition: { duration: 0.14 } },
    transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] as const },
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <BarraSuperior sesion={sesion} dia={dia} tasaDolar={tasaDolar} totalCentavos={venta.totalCentavos} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <Catalogo
          catalogo={catalogo}
          promoDe={promoDe}
          enCarrito={enCarrito}
          avisos={venta.avisos}
          onAgregar={agregarProducto}
        />

        <aside
          aria-label="Ticket de venta"
          className="flex h-[50%] min-h-0 shrink-0 flex-col border-t border-linea bg-white lg:h-auto lg:w-[420px] lg:border-t-0 lg:border-l xl:w-[460px]"
        >
          <nav aria-label="Clientes" className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-linea bg-panel px-3 py-2.5">
            {carritos.map((c) => {
              const unidades = c.lineas.reduce((s, l) => s + l.cantidad, 0);
              const esActivo = c.id === activo.id;
              const descartando = porDescartar === c.id;
              return (
                <div
                  key={c.id}
                  className={`flex shrink-0 items-center rounded-xl border transition-[background-color,border-color] duration-150 ${
                    esActivo ? "border-marca-700 bg-white" : "border-transparent bg-transparent hover:bg-white/70"
                  }`}
                >
                  <button
                    type="button"
                    disabled={enviando}
                    onClick={() => {
                      setErrorCobro(null);
                      setRegistrada(null);
                      despachar({ tipo: "activar", id: c.id });
                    }}
                    aria-current={esActivo ? "true" : undefined}
                    className="presionable flex h-12 items-center gap-2 px-3.5 text-[0.9375rem] font-semibold"
                  >
                    <span className={esActivo ? "text-texto" : "text-suave"}>Cliente {c.numero}</span>
                    {unidades > 0 && (
                      <span
                        className={`numeros grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.75rem] ${
                          esActivo ? "bg-marca-700 text-white" : "bg-linea text-texto"
                        }`}
                      >
                        {unidades}
                      </span>
                    )}
                  </button>
                  {(carritos.length > 1 || unidades > 0) && (
                    <button
                      type="button"
                      disabled={enviando}
                      onClick={() => {
                        if (unidades === 0 || descartando) {
                          despachar({ tipo: "cerrar", id: c.id });
                          setPorDescartar(null);
                        } else setPorDescartar(c.id);
                      }}
                      aria-label={descartando ? `Confirmar descartar Cliente ${c.numero}` : `Cerrar Cliente ${c.numero}`}
                      className={`presionable grid h-12 place-items-center rounded-lg text-[0.8125rem] font-semibold ${
                        descartando ? "mr-1 bg-error px-2.5 text-white" : "-ml-2 w-12 text-suave hover:text-error"
                      }`}
                    >
                      {descartando ? "¿Descartar?" : <X className="size-4" aria-hidden />}
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              disabled={enviando}
              onClick={() => {
                setErrorCobro(null);
                setRegistrada(null);
                despachar({ tipo: "nuevo" });
              }}
              className="presionable flex h-12 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[0.9375rem] font-semibold text-marca-700 hover:bg-white"
            >
              <Plus className="size-[18px]" aria-hidden />
              Cliente
            </button>
          </nav>

          <AnimatePresence mode="wait" initial={false}>
            {registrada ? (
              <motion.div key={`ok-${registrada.carritoId}`} {...panelTransicion} className="flex min-h-0 flex-1 flex-col">
                <VentaLista venta={registrada} onSiguiente={() => setRegistrada(null)} />
              </motion.div>
            ) : modo === "cobro" ? (
              <motion.div key={`cobro-${activo.id}`} {...panelTransicion} className="flex min-h-0 flex-1 flex-col">
                <Cobro
                  totalCentavos={venta.totalCentavos}
                  tasaDolar={tasaDolar}
                  pagos={activo.pagos}
                  enviando={enviando}
                  error={errorCobro}
                  onAgregar={(metodo, monto) => despachar({ tipo: "pagoNuevo", metodo, montoCentavos: monto })}
                  onCambiar={(id, cambios) => despachar({ tipo: "pagoCambiar", id, cambios })}
                  onQuitar={(id) => despachar({ tipo: "pagoQuitar", id })}
                  onVolver={() => cambiarModo("ticket")}
                  onRegistrar={registrar}
                />
              </motion.div>
            ) : (
              <motion.div key={`ticket-${activo.id}`} {...panelTransicion} className="flex min-h-0 flex-1 flex-col">
                {errorCobro && (
                  <p role="alert" className="mx-4 mt-3 rounded-xl bg-error-fondo px-4 py-3 text-[0.9375rem] leading-snug text-error md:mx-5">
                    {errorCobro}
                  </p>
                )}
                <Ticket
                  venta={venta}
                  onCantidad={(productoId, cantidad) => despachar({ tipo: "cantidad", productoId, cantidad })}
                  onVaciar={() => despachar({ tipo: "vaciar" })}
                  onCobrar={() => (venta.totalCentavos === 0 ? registrar() : cambiarModo("cobro"))}
                  enviando={enviando}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </aside>
      </div>
    </div>
  );
}

function VentaLista({ venta, onSiguiente }: { venta: VentaRegistrada; onSiguiente: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pt-8 pb-4">
      <div className="flex-1">
        <CircleCheck className="size-10 text-marca-700" strokeWidth={1.75} aria-hidden />
        <p className="mt-4 text-[1.375rem] font-semibold text-texto">Venta #{venta.numero} registrada</p>
        <p className="numeros mt-1 text-[1rem] text-suave">
          {venta.totalCentavos === 0 ? "Regalía: no hay nada que cobrar." : `Total cobrado ${formatoCordobas(venta.totalCentavos)}`}
        </p>

        {venta.totalCentavos === 0 ? null : venta.cambioCentavos > 0 ? (
          <div className="aparecer-cambio mt-8 rounded-3xl bg-marca px-6 py-6 text-tinta">
            <p className="text-[1rem] font-semibold">Entrega de cambio</p>
            <p className="numeros mt-2 text-[3.5rem] leading-none font-semibold tracking-[-0.02em]">
              {formatoCordobas(venta.cambioCentavos)}
            </p>
          </div>
        ) : (
          <p className="mt-8 rounded-2xl bg-panel px-5 py-4 text-[1rem] text-texto">Sin cambio que entregar.</p>
        )}
        {venta.aviso && (
          <p role="alert" className="mt-4 rounded-2xl bg-error-fondo px-5 py-4 text-[1rem] leading-snug text-error">
            {venta.aviso}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onSiguiente}
        autoFocus
        className="presionable h-16 w-full rounded-2xl bg-tinta text-[1.1875rem] font-semibold text-white hover:bg-marca-900"
      >
        Siguiente cliente
      </button>
    </div>
  );
}
