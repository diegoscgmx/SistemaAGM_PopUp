import type { EstadoDia } from "@/lib/admin/datos";
import { fechaCorta } from "@/lib/admin/formato";

const NOMBRE: Record<EstadoDia, string> = { pendiente: "sin abrir", abierto: "caja abierta", cerrado: "cerrada" };

/**
 * Los días de una feria como cuentas de un collar: aro vacío sin abrir,
 * turquesa abierta, tinta cerrada. Con texto para lectores de pantalla.
 */
export function PuntosDias({ dias }: { dias: { id: string; fecha: string; estado: EstadoDia }[] }) {
  const cerrados = dias.filter((d) => d.estado === "cerrado").length;
  const abierto = dias.some((d) => d.estado === "abierto");
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex items-center gap-1" aria-hidden>
        {dias.map((d) => (
          <span
            key={d.id}
            title={`${fechaCorta(d.fecha)}: ${NOMBRE[d.estado]}`}
            className={`size-2.5 rounded-full ${
              d.estado === "cerrado" ? "bg-texto" : d.estado === "abierto" ? "bg-marca ring-2 ring-marca-200" : "border border-suave/60"
            }`}
          />
        ))}
      </span>
      <span className="text-[0.8125rem] text-suave">
        {abierto ? "Caja abierta · " : ""}
        {cerrados}/{dias.length} {dias.length === 1 ? "día cerrado" : "días cerrados"}
      </span>
    </span>
  );
}
