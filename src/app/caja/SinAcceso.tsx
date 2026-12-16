import { salir } from "@/app/login/acciones";

/**
 * Hay sesión pero el usuario ya no está activo. No se puede redirigir a /login
 * (el proxy lo devolvería aquí): hay que cerrar la sesión primero.
 */
export function SinAcceso() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold text-texto">Tu usuario no está activo</h1>
        <p className="mt-3 text-base leading-relaxed text-suave">
          Pide ayuda a la administradora. Toca Salir para que otra persona pueda entrar.
        </p>
        <form action={salir} className="mt-6">
          <button
            type="submit"
            className="presionable h-14 w-full rounded-xl bg-marca text-[1.0625rem] font-semibold text-tinta hover:bg-marca-hondo"
          >
            Salir
          </button>
        </form>
      </div>
    </main>
  );
}
