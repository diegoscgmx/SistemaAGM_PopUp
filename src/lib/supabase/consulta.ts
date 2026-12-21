import "server-only";
import type { crearClienteServidor } from "./servidor";

export type Cliente = Awaited<ReturnType<typeof crearClienteServidor>>;

type Respuesta<T> = { data: T; error: { message: string } | null };

/**
 * Una consulta que falla se lanza (app/error.tsx ofrece reintentar). Si se
 * tratara como "sin filas", la pantalla mostraría ceros que parecen reales.
 */
export function exigir<T>({ data, error }: Respuesta<T>, que: string): T {
  if (error) throw new Error(`consulta "${que}": ${error.message}`);
  return data;
}

// PostgREST corta cada respuesta en max_rows (1000 en el proyecto y en
// supabase/config.jsonc) y no avisa: el resto simplemente no llega. Toda
// lectura que pueda crecer con las ventas o el catálogo pasa por aquí.
const FILAS_POR_PAGINA = 1000;

/**
 * Pide página tras página hasta que una llega incompleta. La consulta necesita
 * un .order() que no empate; si no, Postgres puede repetir o saltarse filas
 * entre una página y la siguiente.
 */
export async function todasLasFilas<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<Respuesta<T[] | null>>,
  que: string,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += FILAS_POR_PAGINA) {
    const pagina = exigir(await pedir(desde, desde + FILAS_POR_PAGINA - 1), que) ?? [];
    filas.push(...pagina);
    if (pagina.length < FILAS_POR_PAGINA) return filas;
  }
}
