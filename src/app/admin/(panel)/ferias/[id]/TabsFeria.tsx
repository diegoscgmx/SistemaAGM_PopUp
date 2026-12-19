"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Pestañas de una feria: borde turquesa profundo y texto en 600 en la activa (no solo color). */
export function TabsFeria({ feriaId, productos, promos }: { feriaId: string; productos: number; promos: number }) {
  const ruta = usePathname();
  const base = `/admin/ferias/${feriaId}`;
  const tabs = [
    { href: base, texto: "Resumen" },
    { href: `${base}/catalogo`, texto: "Catálogo", cuenta: productos },
    { href: `${base}/promociones`, texto: "Promociones", cuenta: promos },
    { href: `${base}/facturar`, texto: "Facturar" },
    { href: `${base}/datos`, texto: "Datos" },
  ];
  return (
    <nav aria-label="Secciones de la feria" className="print:hidden -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1 border-b border-linea">
        {tabs.map((t) => {
          const actual = ruta === t.href;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={actual ? "page" : undefined}
                className={`-mb-px inline-flex h-12 items-center gap-2 border-b-2 px-3 text-[0.9375rem] whitespace-nowrap transition-colors duration-150 ${
                  actual ? "border-marca-700 font-semibold text-texto" : "border-transparent font-medium text-suave hover:text-texto"
                }`}
              >
                {t.texto}
                {t.cuenta !== undefined && (
                  <span
                    className={`numeros grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.75rem] font-semibold ${
                      actual ? "bg-marca-700 text-white" : "bg-panel text-suave"
                    }`}
                  >
                    {t.cuenta}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
