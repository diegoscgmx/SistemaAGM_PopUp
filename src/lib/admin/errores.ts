// Traduce los errores de Postgres/PostgREST a mensajes que la admin entiende.
// Las funciones de la base ya lanzan sus propios mensajes en español (P0001):
// esos se muestran tal cual.

export interface ErrorBase {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

/** Restricciones con nombre conocido -> qué hacer. */
const RESTRICCIONES: [string, string][] = [
  ["duracion_maxima", "Una feria dura como máximo 31 días."],
  ["fechas_en_orden", "La fecha final no puede ser antes de la inicial."],
  ["ferias_nombre_check", "El nombre de la feria debe tener entre 3 y 120 caracteres."],
  ["ferias_lugar_check", "El lugar admite hasta 200 caracteres."],
  ["productos_codigo_check", "El código va en mayúsculas, sin espacios y con hasta 40 caracteres."],
  ["productos_codigo_key", "Ya existe un producto con ese código."],
  ["productos_nombre_check", "El nombre del producto debe tener entre 2 y 160 caracteres."],
  ["feria_productos_precio_centavos_check", "El precio debe ser mayor que cero."],
  ["feria_productos_feria_id_producto_id_key", "Ese producto ya está en el catálogo de esta feria."],
  ["parametros_segun_tipo", "Revisa los valores de la promoción: no coinciden con su tipo."],
  ["promociones_nombre_check", "El nombre de la promoción debe tener entre 2 y 80 caracteres."],
  ["perfiles_nombre_check", "El nombre debe tener entre 2 y 80 caracteres."],
  ["anulaciones_motivo_check", "Escribe un motivo de 5 a 300 caracteres."],
  ["fondo_caja_centavos_check", "El fondo de caja no puede ser negativo."],
];

export function mensajeDeError(error: ErrorBase | null | undefined, porDefecto = "No se pudo guardar. Revisa la conexión e intenta otra vez."): string {
  if (!error) return porDefecto;
  const texto = `${error.message} ${error.details ?? ""}`;
  for (const [nombre, mensaje] of RESTRICCIONES) {
    if (texto.includes(nombre)) return mensaje;
  }
  switch (error.code) {
    case "P0001":
      return error.message;
    case "42501":
      return "Tu cuenta no tiene permiso para esto. Vuelve a entrar como administración.";
    case "23503":
      return "No se puede borrar: ya tiene ventas registradas. Desactívalo en su lugar.";
    case "23505":
      return "Ya existe un registro igual.";
    case "23514":
      return "Algún dato no es válido. Revisa el formulario.";
    default:
      return porDefecto;
  }
}
