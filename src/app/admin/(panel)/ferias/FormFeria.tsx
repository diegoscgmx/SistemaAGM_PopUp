"use client";
import { LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { areaTexto, botonPeligro, botonPeligroTexto, botonPrimario, botonTexto, campo } from "@/components/admin/clases";
import { Aviso } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { Feria } from "@/lib/admin/datos";
import { fechaCorta, rangoFechas } from "@/lib/admin/formato";
import { borrarFeria, crearFeria, editarFeria } from "../acciones/ferias";

type Origen = { id: string; nombre: string; fechaInicio: string; fechaFin: string };

function diasEntre(inicio: string, fin: string): string[] {
  if (!inicio || !fin || fin < inicio) return [];
  const dias: string[] = [];
  const d = new Date(`${inicio}T12:00:00Z`);
  const f = new Date(`${fin}T12:00:00Z`);
  while (d <= f && dias.length < 40) {
    dias.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dias;
}

export function FormFeria({ feria, origenes = [], sinCaja = true }: { feria?: Feria; origenes?: Origen[]; sinCaja?: boolean }) {
  const router = useRouter();
  const [nombre, setNombre] = useState(feria?.nombre ?? "");
  const [lugar, setLugar] = useState(feria?.lugar ?? "");
  const [inicio, setInicio] = useState(feria?.fechaInicio ?? "");
  const [fin, setFin] = useState(feria?.fechaFin ?? "");
  const [notas, setNotas] = useState(feria?.notas ?? "");
  const [catalogoDe, setCatalogoDe] = useState("");
  const [promosDe, setPromosDe] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const dias = diasEntre(inicio, fin);
  const demasiados = dias.length > 31;

  const guardar = () => {
    if (!inicio || !fin) return setError("Elige la fecha de inicio y la de fin.");
    setError(null);
    const datos = { nombre, lugar, fechaInicio: inicio, fechaFin: fin, notas };
    iniciar(async () => {
      if (feria) {
        const r = await editarFeria(feria.id, datos);
        if (!r.ok) return setError(r.mensaje);
        toast.success("Feria guardada.");
        return;
      }
      const r = await crearFeria(datos, catalogoDe || null, promosDe || null);
      if (!r.ok) return setError(r.mensaje);
      for (const aviso of r.datos.avisos) toast.warning(aviso);
      toast.success("Feria creada. Ahora arma su catálogo.");
      router.push(`/admin/ferias/${r.datos.id}/catalogo`);
    });
  };

  return (
    <form
      className="max-w-2xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <div className="space-y-2">
        <EtiquetaCampo htmlFor="nombre">Nombre</EtiquetaCampo>
        <input
          id="nombre"
          className={campo}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={120}
          required
          placeholder="Por ejemplo: Feria Navideña Galerías"
        />
      </div>
      <div className="space-y-2">
        <EtiquetaCampo htmlFor="lugar">Lugar (opcional)</EtiquetaCampo>
        <input id="lugar" className={campo} value={lugar} onChange={(e) => setLugar(e.target.value)} maxLength={200} placeholder="Centro comercial, ciudad" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <EtiquetaCampo htmlFor="inicio">Primer día</EtiquetaCampo>
          <input
            id="inicio"
            type="date"
            className={campo}
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value);
              if (!fin || fin < e.target.value) setFin(e.target.value);
            }}
            required
          />
        </div>
        <div className="space-y-2">
          <EtiquetaCampo htmlFor="fin">Último día</EtiquetaCampo>
          <input id="fin" type="date" className={campo} value={fin} min={inicio || undefined} onChange={(e) => setFin(e.target.value)} required />
        </div>
      </div>
      {dias.length > 0 && (
        <div className="rounded-2xl bg-panel px-4 py-3" aria-live="polite">
          <p className="text-[0.9375rem] font-semibold text-texto">
            {dias.length === 1 ? "1 día de caja" : `${dias.length} días de caja`} · {rangoFechas(inicio, fin)}
          </p>
          {demasiados ? (
            <p className="mt-1 text-[0.875rem] text-error">Una feria dura como máximo 31 días.</p>
          ) : (
            <p className="mt-1 text-[0.875rem] leading-relaxed text-suave">{dias.map(fechaCorta).join(" · ")}</p>
          )}
          {feria && !sinCaja && (
            <p className="mt-2 text-[0.8125rem] text-suave">Los días que ya tuvieron caja abierta no se pueden quitar de las fechas.</p>
          )}
        </div>
      )}

      {!feria && origenes.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <EtiquetaCampo htmlFor="catalogo-de">Copiar catálogo de</EtiquetaCampo>
            <select id="catalogo-de" className={campo} value={catalogoDe} onChange={(e) => setCatalogoDe(e.target.value)}>
              <option value="">Empezar vacío</option>
              {origenes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre} ({rangoFechas(o.fechaInicio, o.fechaFin)})
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <EtiquetaCampo htmlFor="promos-de">Copiar promociones de</EtiquetaCampo>
            <select id="promos-de" className={campo} value={promosDe} onChange={(e) => setPromosDe(e.target.value)}>
              <option value="">Sin promociones</option>
              {origenes.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nombre} ({rangoFechas(o.fechaInicio, o.fechaFin)})
                </option>
              ))}
            </select>
            {promosDe && !catalogoDe && (
              <p className="text-[0.8125rem] leading-snug text-suave">Las promociones se aplican a productos por código: sin catálogo quedarán sin productos.</p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <EtiquetaCampo htmlFor="notas">Notas (opcional)</EtiquetaCampo>
        <textarea id="notas" className={areaTexto} value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={1000} />
      </div>

      <Aviso>{error}</Aviso>
      <button type="submit" disabled={enviando || demasiados} className={`${botonPrimario} w-full sm:w-auto sm:min-w-56`}>
        {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
        {feria ? "Guardar cambios" : "Crear feria"}
      </button>
      {feria && <BorrarFeria feriaId={feria.id} sinCaja={sinCaja} />}
    </form>
  );
}

function BorrarFeria({ feriaId, sinCaja }: { feriaId: string; sinCaja: boolean }) {
  const router = useRouter();
  const [seguro, setSeguro] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  if (!sinCaja) {
    return (
      <p className="border-t border-linea pt-6 text-[0.875rem] leading-relaxed text-suave">
        Esta feria ya tuvo la caja abierta, así que no se puede borrar: sus ventas y cierres son historial.
      </p>
    );
  }
  return (
    <div className="space-y-3 border-t border-linea pt-6">
      {!seguro ? (
        <button type="button" className={`${botonPeligroTexto} -ml-3`} onClick={() => setSeguro(true)}>
          <Trash2 className="size-[18px]" aria-hidden />
          Borrar esta feria
        </button>
      ) : (
        <>
          <p className="text-[0.9375rem] leading-snug text-texto">Se borran sus días, su catálogo y sus promociones. No se puede deshacer.</p>
          <Aviso>{error}</Aviso>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={enviando}
              className={botonPeligro}
              onClick={() =>
                iniciar(async () => {
                  const r = await borrarFeria(feriaId);
                  if (!r.ok) return setError(r.mensaje);
                  toast.success("Feria borrada.");
                  router.push("/admin/ferias");
                })
              }
            >
              {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
              Sí, borrar la feria
            </button>
            <button type="button" className={`${botonTexto} text-suave`} onClick={() => setSeguro(false)}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </div>
  );
}
