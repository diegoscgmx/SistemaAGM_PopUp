"use client";
import { LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { botonPrimario } from "@/components/admin/clases";
import { CampoMonto } from "@/components/admin/CampoMonto";
import { Aviso } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import { dolaresACordobas, formatoCordobas } from "@/lib/dinero";
import { guardarTasaDolar } from "../acciones/ajustes";

export function TasaDolar({ tasa }: { tasa: number }) {
  const [texto, setTexto] = useState(String(tasa));
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const valor = Number(texto.replace(",", "."));
  const valida = texto.trim() !== "" && Number.isFinite(valor) && valor > 0;

  return (
    <form
      className="max-w-md space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valida) return setError("Escribe la tasa, por ejemplo 36.62.");
        setError(null);
        iniciar(async () => {
          const r = await guardarTasaDolar(valor);
          if (!r.ok) return setError(r.mensaje);
          toast.success(`Tasa guardada: C$${valor} por dólar.`);
        });
      }}
    >
      <div className="space-y-1.5">
        <EtiquetaCampo htmlFor="tasa">Córdobas por dólar</EtiquetaCampo>
        <CampoMonto id="tasa" value={texto} onChange={(e) => setTexto(e.target.value)} aria-invalid={!valida} />
      </div>
      {valida && (
        <p className="numeros text-[0.9375rem] text-suave">
          US$20 = {formatoCordobas(dolaresACordobas(2000, valor))} · US$100 = {formatoCordobas(dolaresACordobas(10000, valor))}
        </p>
      )}
      <Aviso>{error}</Aviso>
      <button type="submit" disabled={enviando || valor === tasa} className={botonPrimario}>
        {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
        Guardar tasa
      </button>
    </form>
  );
}
