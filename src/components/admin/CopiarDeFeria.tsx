"use client";
import { LoaderCircle } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { EtiquetaCampo } from "@/components/campos";
import type { OtraFeria } from "@/lib/admin/datos";
import { rangoFechas } from "@/lib/admin/formato";
import { botonPrimario, botonTexto, campo } from "./clases";
import { Aviso } from "./ui";

type Copia = { ok: true; datos: number } | { ok: false; mensaje: string };

/** Panel "copiar de otra feria" del catálogo y de las promociones. */
export function CopiarDeFeria({
  origenes,
  copiar,
  aviso,
  ayuda,
  textoBoton,
  onListo,
}: {
  origenes: OtraFeria[];
  copiar: (origenId: string) => Promise<Copia>;
  /** Lo que dice el aviso al terminar, según cuántas cosas se copiaron. */
  aviso: (copiadas: number) => string;
  ayuda: string;
  textoBoton: string;
  onListo: () => void;
}) {
  const idCampo = useId();
  const [origen, setOrigen] = useState(origenes[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <form
      className="mt-4 space-y-4 rounded-2xl border border-linea bg-panel p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await copiar(origen);
          if (!r.ok) return setError(r.mensaje);
          toast.success(aviso(r.datos));
          onListo();
        });
      }}
    >
      <div className="max-w-lg space-y-1.5">
        <EtiquetaCampo htmlFor={idCampo}>Feria de origen</EtiquetaCampo>
        <select id={idCampo} className={campo} value={origen} onChange={(e) => setOrigen(e.target.value)}>
          {origenes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre} ({rangoFechas(o.fechaInicio, o.fechaFin)})
            </option>
          ))}
        </select>
      </div>
      <p className="text-[0.8125rem] text-suave">{ayuda}</p>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando || !origen} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {textoBoton}
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
