// Límites que se revisan en pantalla, en las acciones y en la base. Si cambia
// uno aquí, hay que cambiar también su CHECK o su función en supabase/migrations.

/** El PIN de los vendedores. */
export const LARGO_PIN = 6;
export const PIN_VALIDO = new RegExp(`^\\d{${LARGO_PIN}}$`);

/** Igual que scripts/usuarios.mjs. */
export const LARGO_MINIMO_CONTRASENA = 10;

/** Anular una venta, reabrir un día o cerrar con diferencia piden un motivo de al menos esto. */
export const MINIMO_MOTIVO = 5;
