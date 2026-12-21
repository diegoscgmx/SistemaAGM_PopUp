import { useMemo } from "react";
import { normalizar } from "@/lib/texto";

/**
 * Lo que coincide con lo buscado en código o nombre, sin importar tildes ni
 * mayúsculas. Los textos se normalizan una vez por catálogo y no en cada tecla:
 * con mil productos se notaba.
 */
export function useBuscarProductos<T extends { codigo: string; nombre: string }>(productos: T[], busqueda: string): T[] {
  const indice = useMemo(() => productos.map((p) => ({ p, codigo: normalizar(p.codigo), nombre: normalizar(p.nombre) })), [productos]);
  return useMemo(() => {
    const q = normalizar(busqueda);
    if (!q) return productos;
    return indice.filter((i) => i.codigo.includes(q) || i.nombre.includes(q)).map((i) => i.p);
  }, [indice, productos, busqueda]);
}
