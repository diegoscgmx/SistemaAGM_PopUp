"use client";
import { ArrowRight, History, LoaderCircle, LockKeyhole, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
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
// Abierta: lo esperado y el conteo con la losa del cuadre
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

  const contadoC = cordobas.trim() === "" ? null : aCentavos(cordobas);
  const contadoD = dolares.trim() === "" ? (r.dolaresRecibidos === 0 ? 0 : null) : aCentavos(dolares);
  const listo = contadoC !== null && contadoD !== null;
  const difC = contadoC === null ? null : contadoC - r.efectivoEsperado;
  const difD = contadoD === null ? null : contadoD - r.dolaresRecibidos;
  const hayDiferencia = (difC ?? 0) !== 0 || (difD ?? 0) !== 0;

  const cerrar = () => {
    if (contadoC === null || contadoD === null) return setError("Escribe lo que contaste en córdobas y en dólares.");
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
      const d = res.datos.diferencia;
      toast.success(d === 0 ? "Caja cerrada. Cuadró." : `Caja cerrada. ${d < 0 ? "Faltaron" : "Sobraron"} ${formatoCordobas(Math.abs(d))}.`);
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

          <LosaCuadre diferencia={difC} />
          {r.dolaresRecibidos > 0 || (contadoD ?? 0) > 0 ? <LineaCuadreDolares diferencia={difD} /> : null}

          <div className="space-y-2">
            <EtiquetaCampo htmlFor="notas">{hayDiferencia ? "¿Por qué no cuadra?" : "Notas (opcional)"}</EtiquetaCampo>
            <textarea
              id="notas"
              className={areaTexto}
              value={notas}
              maxLength={500}
              onChange={(e) => setNotas(e.target.value)}
              placeholder={hayDiferencia ? "Por ejemplo: se dio cambio de más en la venta 14" : ""}
            />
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
 * La losa del cuadre: el eco de la losa del cambio en la caja. Es el número
 * más grande del panel. Turquesa si cuadra, rojo si falta, blanco si sobra;
 * el texto siempre dice cuál (no solo el color).
 */
function LosaCuadre({ diferencia, final = false }: { diferencia: number | null; final?: boolean }) {
  if (diferencia === null) {
    return (
      <div className="rounded-3xl border border-dashed border-marca-200 px-5 py-5 text-[0.9375rem] text-suave">
        Escribe los córdobas contados para ver si cuadra.
      </div>
    );
  }
  const cuadra = diferencia === 0;
  const falta = diferencia < 0;
  const clase = cuadra ? "bg-marca text-tinta" : falta ? "bg-error-fondo text-error" : "border border-linea bg-white text-marca-800";
  const texto = cuadra ? (final ? "Cuadró" : "Cuadra") : falta ? (final ? "Faltaron" : "Faltan") : final ? "Sobraron" : "Sobran";
  return (
    <div className={`rounded-3xl px-5 py-5 ${clase}`} aria-live="polite">
      <p className="text-[0.9375rem] font-semibold">{cuadra ? "Córdobas" : `${texto} en córdobas`}</p>
      <p className="numeros mt-1 text-[2.5rem] leading-none font-semibold tracking-[-0.02em]">
        {cuadra ? texto : formatoCordobas(Math.abs(diferencia))}
      </p>
    </div>
  );
}

function LineaCuadreDolares({ diferencia, final = false }: { diferencia: number | null; final?: boolean }) {
  let texto = "Escribe los dólares contados.";
  let clase = "text-suave";
  if (diferencia !== null) {
    if (diferencia === 0) {
      texto = final ? "Los dólares cuadraron." : "Los dólares cuadran.";
      clase = "text-marca-800";
    } else if (diferencia < 0) {
      texto = `${final ? "Faltaron" : "Faltan"} ${formatoDolares(-diferencia)} en dólares.`;
      clase = "text-error";
    } else {
      texto = `${final ? "Sobraron" : "Sobran"} ${formatoDolares(diferencia)} en dólares.`;
      clase = "text-marca-800";
    }
  }
  return <p className={`numeros rounded-2xl border border-linea bg-white px-4 py-3 text-[0.9375rem] font-semibold ${clase}`}>{texto}</p>;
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

      <LosaCuadre diferencia={dia.diferencia} final />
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
      {(dia.dolaresEsperados ?? 0) > 0 || (dia.dolaresContados ?? 0) > 0 ? (
        <LineaCuadreDolares diferencia={dia.diferenciaDolares} final />
      ) : null}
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
