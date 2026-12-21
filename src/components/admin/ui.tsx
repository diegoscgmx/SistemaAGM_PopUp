import { ChevronLeft, CircleAlert, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { EstadoDia } from "@/lib/admin/datos";
import { formatoCordobas, formatoDolares } from "@/lib/dinero";
import { campoFila } from "./clases";

const ESTADOS: Record<EstadoDia, { texto: string; clase: string; punto: string }> = {
  pendiente: { texto: "Sin abrir", clase: "bg-panel text-suave border-linea", punto: "bg-suave/50" },
  abierto: { texto: "Caja abierta", clase: "bg-marca-100 text-marca-800 border-marca-200", punto: "bg-marca-700" },
  cerrado: { texto: "Cerrada", clase: "bg-white text-texto border-linea", punto: "bg-texto" },
};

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

/** El oro se reserva para descuentos: si se usa en otra cosa deja de decir "promo" de un vistazo. */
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

export function Vacio({ titulo, children, accion }: { titulo: string; children?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-marca-200 px-6 py-10 text-center">
      <p className="text-[1.0625rem] font-semibold text-texto">{titulo}</p>
      {children && <p className="mx-auto mt-2 max-w-md text-[0.9375rem] leading-relaxed text-suave">{children}</p>}
      {accion && <div className="mt-5 flex justify-center">{accion}</div>}
    </div>
  );
}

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

export function EnlaceVolver({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={`presionable -ml-2 inline-flex h-12 items-center gap-1 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:bg-marca-50 ${className}`}
    >
      <ChevronLeft className="size-[18px]" aria-hidden />
      {children}
    </Link>
  );
}

export function CampoBusqueda({
  valor,
  onCambio,
  placeholder,
  etiqueta,
  className = "",
}: {
  valor: string;
  onCambio: (valor: string) => void;
  placeholder: string;
  etiqueta: string;
  className?: string;
}) {
  return (
    <div className={`relative min-w-0 flex-1 ${className}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-suave" aria-hidden />
      <input
        type="search"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={placeholder}
        aria-label={etiqueta}
        className={`${campoFila} bg-panel pl-10 focus:bg-white`}
      />
    </div>
  );
}

/**
 * Interruptor con el estado escrito al lado: en la feria hay sol sobre la
 * pantalla y el color solo no se distingue. El ancho fijo del texto evita que
 * la fila salte al cambiar de estado.
 */
export function Interruptor({
  encendido,
  texto,
  anchoTexto,
  etiqueta,
  deshabilitado,
  onCambiar,
}: {
  encendido: boolean;
  texto: string;
  anchoTexto: string;
  etiqueta: string;
  deshabilitado?: boolean;
  onCambiar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={onCambiar}
      className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-2.5 text-[0.875rem] font-medium text-suave hover:bg-marca-50"
    >
      <span className={`relative h-6 w-10 rounded-full transition-colors duration-150 ${encendido ? "bg-marca-700" : "bg-linea"}`} aria-hidden>
        <span
          className={`absolute top-0.5 left-0 size-5 rounded-full bg-white transition-transform duration-200 ease-[var(--ease-salida)] ${
            encendido ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </span>
      <span className={`${anchoTexto} text-left`}>{texto}</span>
    </button>
  );
}
