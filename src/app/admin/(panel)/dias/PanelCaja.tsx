"use client";
import { ArrowRight, CircleAlert, CircleCheck, CirclePlus, History, LoaderCircle, LockKeyhole, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { areaTexto, botonBorde, botonCaja, botonConfirmar, botonTexto } from "@/components/admin/clases";
import { CampoMonto } from "@/components/admin/CampoMonto";
import { Aviso } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { DetalleDia } from "@/lib/admin/datos";
import { fechaCorta, fechaHora, horaManagua } from "@/lib/admin/formato";
import { aCentavos, aTextoEditable, formatoCordobas, formatoDolares } from "@/lib/dinero";
import { abrirDia, cerrarDia, reabrirDia } from "../acciones/caja";

const FONDO_POR_DEFECTO = 350000;
const MINIMO_MOTIVO = 5;

export function PanelCaja({ detalle, hoy }: { detalle: DetalleDia; hoy: string }) {
  const { dia } = detalle;
  if (dia.estado === "pendiente") return <AbrirCaja detalle={detalle} hoy={hoy} />;
  if (dia.estado === "abierto") return <CerrarCaja detalle={detalle} />;
  return <CajaCerrada detalle={detalle} />;
}

function Encabezado({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[1.375rem] leading-tight font-semibold text-texto">{titulo}</h2>
      {children && <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-suave">{children}</p>}
    </div>
  );
}

function OtroAbierto({ otro }: { otro: NonNullable<DetalleDia["otroAbierto"]> }) {
  return (
    <div className="rounded-2xl border border-linea bg-white p-4">
      <p className="text-[0.9375rem] leading-snug text-texto">
        La caja del <strong className="font-semibold">{fechaCorta(otro.fecha)}</strong> ({otro.feria}) sigue abierta. Solo puede haber una
        caja abierta a la vez: ciérrala primero.
      </p>
      <Link href={`/admin/dias/${otro.id}`} className={`${botonBorde} mt-3 w-full`}>
        Ir a esa caja
        <ArrowRight className="size-[18px]" aria-hidden />
      </Link>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pendiente: abrir con el fondo
// ---------------------------------------------------------------------------
function AbrirCaja({ detalle, hoy }: { detalle: DetalleDia; hoy: string }) {
  const { dia, otroAbierto } = detalle;
  const [fondo, setFondo] = useState(aTextoEditable(FONDO_POR_DEFECTO));
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const fondoCentavos = aCentavos(fondo);
  const otroDia = dia.fecha !== hoy;

  const abrir = () => {
    if (fondoCentavos === null) return setError("Escribe el fondo de caja, por ejemplo 3500.");
    setError(null);
    iniciar(async () => {
      const r = await abrirDia(dia.id, fondoCentavos);
      if (!r.ok) setError(r.mensaje);
      else toast.success("Caja abierta. Los vendedores ya pueden cobrar.");
    });
  };

  return (
    <div className="space-y-5">
      <Encabezado titulo="Caja sin abrir">Ábrela para que los vendedores puedan cobrar este día.</Encabezado>
      {otroAbierto ? (
        <OtroAbierto otro={otroAbierto} />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            abrir();
          }}
        >
          <div className="space-y-2">
            <EtiquetaCampo htmlFor="fondo">Fondo de caja</EtiquetaCampo>
            <CampoMonto
              id="fondo"
              value={fondo}
              onChange={(e) => setFondo(e.target.value)}
              aria-invalid={fondoCentavos === null}
              aria-describedby="fondo-ayuda"
            />
            <p id="fondo-ayuda" className="text-[0.8125rem] text-suave">
              El efectivo con el que empieza la caja. Se suma al esperado del cierre.
            </p>
          </div>
          {otroDia && (
            <Aviso tono="info">
              Este día es el {fechaCorta(dia.fecha)} y hoy es {fechaCorta(hoy)}. Revisa que sea la caja correcta.
            </Aviso>
          )}
          <Aviso>{error}</Aviso>
          <button type="submit" disabled={enviando} className={botonCaja}>
            {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
            Abrir caja
          </button>
        </form>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Abierta: lo esperado y el conteo con el cuadre de las dos monedas
// ---------------------------------------------------------------------------
function CerrarCaja({ detalle }: { detalle: DetalleDia }) {
  const { dia } = detalle;
  const r = dia.resumen;
  const cambioDolares = r.fondo + r.efectivo - r.efectivoEsperado;

  const [contando, setContando] = useState(false);
  const [cordobas, setCordobas] = useState("");
  const [dolares, setDolares] = useState("");
  const [notas, setNotas] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const campoNotas = useRef<HTMLTextAreaElement>(null);

  const contadoC = cordobas.trim() === "" ? null : aCentavos(cordobas);
  const contadoD = dolares.trim() === "" ? (r.dolaresRecibidos === 0 ? 0 : null) : aCentavos(dolares);
  const listo = contadoC !== null && contadoD !== null;
  const difC = contadoC === null ? null : contadoC - r.efectivoEsperado;
  const difD = contadoD === null ? null : contadoD - r.dolaresRecibidos;
  const hayDiferencia = (difC ?? 0) !== 0 || (difD ?? 0) !== 0;
  // Si no cuadra, el motivo es obligatorio (la base también lo exige al cerrar).
  const faltaMotivo = hayDiferencia && notas.trim().length < MINIMO_MOTIVO;

  const cerrar = () => {
    if (contadoC === null || contadoD === null) return setError("Escribe lo que contaste en córdobas y en dólares.");
    if (faltaMotivo) {
      setConfirmar(false);
      setError("La caja no cuadra: escribe por qué antes de cerrarla.");
      campoNotas.current?.focus();
      return;
    }
    if (!confirmar) return setConfirmar(true);
    setError(null);
    iniciar(async () => {
      const res = await cerrarDia(dia.id, contadoC, contadoD, notas);
      if (!res.ok) {
        setError(res.mensaje);
        setConfirmar(false);
        return;
      }
      // El cuadre final lo calcula la base al cerrar: si entró una venta mientras contabas, aquí se ve.
      const { diferencia: c, diferenciaDolares: d } = res.datos;
      const partes = [
        c !== 0 && `${c < 0 ? "faltaron" : "sobraron"} ${formatoCordobas(Math.abs(c))}`,
        d !== 0 && `${d < 0 ? "faltaron" : "sobraron"} ${formatoDolares(Math.abs(d))}`,
      ].filter(Boolean);
      toast.success(partes.length ? `Caja cerrada: ${partes.join(" y ")}.` : "Caja cerrada. Cuadró.");
    });
  };

  return (
    <div className="space-y-5">
      <Encabezado titulo="Caja abierta">
        Desde las {dia.abiertoEn ? horaManagua(dia.abiertoEn) : "—"}
        {dia.abiertoPor ? ` · la abrió ${dia.abiertoPor}` : ""}.
      </Encabezado>

      <div className="rounded-2xl border border-linea bg-white">
        <p className="px-4 pt-4 text-[0.9375rem] font-semibold text-texto">Debe haber en la caja</p>
        <dl className="mt-2 space-y-1.5 px-4 pb-4 text-[0.9375rem]">
          <Renglon nombre="Fondo" valor={formatoCordobas(r.fondo)} />
          <Renglon nombre="Cobrado en efectivo" valor={`+ ${formatoCordobas(r.efectivo)}`} />
          {cambioDolares > 0 && <Renglon nombre="Cambio de pagos en US$" valor={`− ${formatoCordobas(cambioDolares)}`} />}
        </dl>
        <dl className="space-y-1.5 border-t border-linea px-4 py-3">
          <Renglon fuerte nombre="Córdobas" valor={formatoCordobas(r.efectivoEsperado)} />
          <Renglon fuerte nombre="Dólares" valor={formatoDolares(r.dolaresRecibidos)} />
        </dl>
      </div>

      {!contando ? (
        <button type="button" className={botonCaja} onClick={() => setContando(true)}>
          <LockKeyhole className="size-5" aria-hidden />
          Contar y cerrar la caja
        </button>
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            cerrar();
          }}
        >
          <div className="space-y-2">
            <EtiquetaCampo htmlFor="contado-c">Córdobas contados</EtiquetaCampo>
            <CampoMonto
              id="contado-c"
              autoFocus
              placeholder="0.00"
              value={cordobas}
              onChange={(e) => {
                setCordobas(e.target.value);
                setConfirmar(false);
              }}
              aria-invalid={cordobas.trim() !== "" && contadoC === null}
            />
          </div>
          <div className="space-y-2">
            <EtiquetaCampo htmlFor="contado-d">Dólares contados</EtiquetaCampo>
            <CampoMonto
              id="contado-d"
              prefijo="US$"
              placeholder="0.00"
              value={dolares}
              onChange={(e) => {
                setDolares(e.target.value);
                setConfirmar(false);
              }}
              aria-invalid={dolares.trim() !== "" && contadoD === null}
            />
          </div>

          <CuadreMonedas cordobas={difC} dolares={difD} />

          <div className="space-y-2">
            <EtiquetaCampo htmlFor="notas">{hayDiferencia ? "¿Por qué no cuadra?" : "Notas (opcional)"}</EtiquetaCampo>
            <textarea
              ref={campoNotas}
              id="notas"
              className={areaTexto}
              value={notas}
              maxLength={500}
              aria-invalid={faltaMotivo && error !== null}
              aria-describedby={hayDiferencia ? "notas-ayuda" : undefined}
              onChange={(e) => {
                setNotas(e.target.value);
                if (error) setError(null);
              }}
              placeholder={hayDiferencia ? "Por ejemplo: se dio cambio de más en la venta 14" : ""}
            />
            {hayDiferencia && (
              <p id="notas-ayuda" className="text-[0.8125rem] text-suave">
                Obligatorio cuando la caja no cuadra. Queda guardado con el cierre.
              </p>
            )}
          </div>

          <Aviso>{error}</Aviso>
          {confirmar && (
            <p className="text-[0.9375rem] leading-snug text-texto" role="status">
              Al cerrar, nadie podrá vender más este día. Si hace falta, se puede reabrir con un motivo.
            </p>
          )}
          <button type="submit" disabled={enviando || !listo} className={confirmar ? botonConfirmar : botonCaja}>
            {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
            {confirmar ? "Sí, cerrar la caja" : "Cerrar la caja"}
          </button>
          <button
            type="button"
            className={`${botonTexto} w-full text-suave`}
            onClick={() => {
              setContando(false);
              setConfirmar(false);
              setError(null);
            }}
          >
            Todavía no
          </button>
        </form>
      )}
    </div>
  );
}

function Renglon({ nombre, valor, fuerte = false }: { nombre: string; valor: string; fuerte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={fuerte ? "font-semibold text-texto" : "text-suave"}>{nombre}</dt>
      <dd className={`numeros text-right ${fuerte ? "text-[1.0625rem] font-semibold text-texto" : "text-texto"}`}>{valor}</dd>
    </div>
  );
}

/**
 * El cuadre de la caja: córdobas y dólares lado a lado, con el mismo tamaño,
 * porque las dos monedas pesan igual al cerrar. Turquesa claro si cuadra,
 * rojo si falta, blanco si sobra; la palabra siempre lo dice (no solo el color).
 */
function CuadreMonedas({ cordobas, dolares, final = false }: { cordobas: number | null; dolares: number | null; final?: boolean }) {
  return (
    <div className="@container">
      <div className="grid gap-2 @[20rem]:grid-cols-2" aria-live="polite">
        <EstadoMoneda moneda="córdobas" diferencia={cordobas} formato={formatoCordobas} final={final} />
        <EstadoMoneda moneda="dólares" diferencia={dolares} formato={formatoDolares} final={final} />
      </div>
    </div>
  );
}

function EstadoMoneda({
  moneda,
  diferencia,
  formato,
  final,
}: {
  moneda: string;
  diferencia: number | null;
  formato: (centavos: number) => string;
  final: boolean;
}) {
  const Moneda = moneda.charAt(0).toUpperCase() + moneda.slice(1);
  if (diferencia === null) {
    return (
      <div className="flex min-h-[6.5rem] flex-col justify-between rounded-2xl border border-dashed border-marca-200 px-4 py-3.5">
        <p className="text-[0.875rem] font-semibold text-suave">{Moneda}</p>
        <p className="text-[0.9375rem] leading-snug text-suave">{final ? "No se registró el conteo." : "Escribe lo contado para ver si cuadra."}</p>
      </div>
    );
  }
  const cuadra = diferencia === 0;
  const falta = diferencia < 0;
  const estado = cuadra ? (final ? "Cuadró" : "Cuadra") : falta ? (final ? "Faltaron" : "Faltan") : final ? "Sobraron" : "Sobran";
  const Icono = cuadra ? CircleCheck : falta ? CircleAlert : CirclePlus;
  const clase = cuadra
    ? "border-marca-200 bg-marca-50 text-marca-800"
    : falta
      ? "border-error/25 bg-error-fondo text-error"
      : "border-linea bg-white text-marca-800";
  return (
    <div className={`@container flex min-h-[6.5rem] flex-col justify-between gap-2 rounded-2xl border px-4 py-3.5 ${clase}`}>
      <p className="flex items-center gap-1.5 text-[0.875rem] font-semibold">
        <Icono className="size-[18px] shrink-0" aria-hidden />
        {cuadra ? Moneda : `${estado} en ${moneda}`}
      </p>
      {/* El monto se achica con la ficha para que quepan cifras de seis dígitos. */}
      <p className="numeros text-[clamp(1.125rem,13cqi,1.625rem)] leading-none font-semibold tracking-[-0.01em] whitespace-nowrap">{cuadra ? estado : formato(Math.abs(diferencia))}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cerrada: el cuadre guardado y reabrir con motivo
// ---------------------------------------------------------------------------
function CajaCerrada({ detalle }: { detalle: DetalleDia }) {
  const { dia, otroAbierto, reaperturas } = detalle;
  const [reabriendo, setReabriendo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const reabrir = () => {
    if (motivo.trim().length < 5) return setError("Escribe el motivo (al menos 5 caracteres). Queda en el historial.");
    setError(null);
    iniciar(async () => {
      const r = await reabrirDia(dia.id, motivo);
      if (!r.ok) setError(r.mensaje);
      else toast.success("Caja reabierta. Ciérrala de nuevo al terminar.");
    });
  };

  return (
    <div className="space-y-5">
      <Encabezado titulo="Caja cerrada">
        {dia.cerradoEn ? `A las ${horaManagua(dia.cerradoEn)}` : ""}
        {dia.cerradoPor ? ` · la cerró ${dia.cerradoPor}` : ""}. Ya no se puede vender este día.
      </Encabezado>

      <CuadreMonedas cordobas={dia.diferencia} dolares={dia.diferenciaDolares} final />
      <div className="rounded-2xl border border-linea bg-white px-4 py-3">
        <dl className="space-y-1.5 text-[0.9375rem]">
          <Renglon nombre="Córdobas esperados" valor={formatoCordobas(dia.efectivoEsperado ?? 0)} />
          <Renglon nombre="Córdobas contados" valor={formatoCordobas(dia.efectivoContado ?? 0)} />
        </dl>
        <dl className="mt-3 space-y-1.5 border-t border-linea pt-3 text-[0.9375rem]">
          <Renglon nombre="Dólares esperados" valor={formatoDolares(dia.dolaresEsperados ?? 0)} />
          <Renglon nombre="Dólares contados" valor={formatoDolares(dia.dolaresContados ?? 0)} />
        </dl>
      </div>
      {dia.notasCierre && (
        <div>
          <p className="text-[0.8125rem] font-medium text-suave">Notas del cierre</p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line text-texto">{dia.notasCierre}</p>
        </div>
      )}

      {reaperturas.length > 0 && (
        <div>
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-suave">
            <History className="size-4" aria-hidden />
            Reaperturas
          </p>
          <ul className="mt-2 space-y-2">
            {reaperturas.map((x) => (
              <li key={x.en} className="text-[0.9375rem] leading-snug">
                <span className="text-texto">{x.motivo}</span>
                <span className="block text-[0.8125rem] text-suave">
                  {fechaHora(x.en)} · {x.por}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-linea pt-5">
        {otroAbierto ? (
          <OtroAbierto otro={otroAbierto} />
        ) : !reabriendo ? (
          <button type="button" className={`${botonBorde} w-full`} onClick={() => setReabriendo(true)}>
            <RotateCcw className="size-[18px]" aria-hidden />
            Reabrir la caja
          </button>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              reabrir();
            }}
          >
            <p className="text-[0.9375rem] leading-relaxed text-suave">
              Se borra el conteo y se vuelve a vender o anular en este día. El motivo queda en el historial.
            </p>
            <div className="space-y-2">
              <EtiquetaCampo htmlFor="motivo-reabrir">Motivo</EtiquetaCampo>
              <textarea
                id="motivo-reabrir"
                autoFocus
                className={areaTexto}
                value={motivo}
                maxLength={300}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Por ejemplo: hay que anular la venta 12"
              />
            </div>
            <Aviso>{error}</Aviso>
            <button type="submit" disabled={enviando} className={botonConfirmar}>
              {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
              Reabrir la caja
            </button>
            <button type="button" className={`${botonTexto} w-full text-suave`} onClick={() => setReabriendo(false)}>
              Cancelar
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
