import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { EstadoDia } from "@/lib/admin/datos";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";

const ESTADOS: Record<EstadoDia, { texto: string; clase: string; punto: string }> = {
  pendiente: { texto: "Sin abrir", clase: "bg-panel text-suave border-linea", punto: "bg-suave/50" },
  abierto: { texto: "Caja abierta", clase: "bg-marca-100 text-marca-800 border-marca-200", punto: "bg-marca-700" },
  cerrado: { texto: "Cerrada", clase: "bg-white text-texto border-linea", punto: "bg-texto" },
};

/** Estado de un día: texto + punto + tono (no solo color). */
export function ChipEstado({ estado, className = "" }: { estado: EstadoDia; className?: string }) {
  const e = ESTADOS[estado];
  return (
    <span className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[0.8125rem] font-semibold ${e.clase} ${className}`}>
      <span className={`size-2 rounded-full ${e.punto}`} aria-hidden />
      {e.texto}
    </span>
  );
}

/** Diferencia del cuadre en una píldora: "Cuadró", "Faltó C$50.00", "Sobró C$20.00". */
export function ChipDiferencia({ centavos, dolares = false }: { centavos: number | null; dolares?: boolean }) {
  if (centavos == null) return null;
  const fmt = dolares ? formatoDolares : formatoCordobas;
  if (centavos === 0) {
    return <span className="inline-flex h-7 items-center rounded-full bg-marca-100 px-2.5 text-[0.8125rem] font-semibold text-marca-800">Cuadró</span>;
  }
  return centavos < 0 ? (
    <span className="numeros inline-flex h-7 items-center rounded-full bg-error-fondo px-2.5 text-[0.8125rem] font-semibold text-error">
      Faltó {fmt(-centavos)}
    </span>
  ) : (
    <span className="numeros inline-flex h-7 items-center rounded-full border border-linea bg-white px-2.5 text-[0.8125rem] font-semibold text-marca-800">
      Sobró {fmt(centavos)}
    </span>
  );
}

/** Píldora oro: solo promociones y ahorros (DESIGN.md). */
export function ChipPromo({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 shrink-0 items-center rounded-full border border-oro-linea bg-oro-fondo px-2 text-[0.75rem] font-semibold text-oro">
      {children}
    </span>
  );
}

export function Aviso({ children, tono = "error", id }: { children: ReactNode; tono?: "error" | "info"; id?: string }) {
  if (!children) return null;
  return (
    <p
      id={id}
      role={tono === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-[0.9375rem] leading-snug ${
        tono === "error" ? "bg-error-fondo text-error" : "bg-marca-50 text-marca-900"
      }`}
    >
      <CircleAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Estado vacío que enseña qué hacer. */
export function Vacio({ titulo, children, accion }: { titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-marca-200 px-6 py-10 text-center">
      <p className="text-[1.0625rem] font-semibold text-texto">{titulo}</p>
      {children && <p className="mx-auto mt-2 max-w-md text-[0.9375rem] leading-relaxed text-suave">{children}</p>}
      {accion && <div className="mt-5 flex justify-center">{accion}</div>}
    </div>
  );
}

/** Esqueleto de página mientras carga (misma forma, nada salta). */
export function EsqueletoPagina({ columnaCaja = false }: { columnaCaja?: boolean }) {
  return (
    <div className={`mx-auto max-w-[1366px] ${columnaCaja ? "lg:grid lg:grid-cols-[minmax(0,1fr)_400px]" : ""}`} aria-busy="true" aria-label="Cargando">
      <div className="px-4 py-6 md:px-6">
        <div className="h-5 w-40 animate-pulse rounded bg-panel" />
        <div className="mt-3 h-9 w-72 animate-pulse rounded-lg bg-panel" />
        <div className="mt-8 h-24 animate-pulse rounded-2xl bg-panel" />
        <div className="mt-6 space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-panel" />
          ))}
        </div>
      </div>
      {columnaCaja && <div className="hidden border-l border-linea bg-panel lg:block" />}
    </div>
  );
}
