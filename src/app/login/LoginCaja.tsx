"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, Delete, KeyRound, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Logo } from "@/components/Logo";
import { entrarComoAdmin, entrarConPin, type ResultadoLogin } from "./acciones";

export interface Vendedor {
  id: string;
  nombre: string;
}

type Paso = { tipo: "elegir" } | { tipo: "pin"; vendedor: Vendedor } | { tipo: "admin" };

const LARGO_PIN = 6;

const SIN_CONEXION: Extract<ResultadoLogin, { ok: false }> = {
  ok: false,
  mensaje: "Sin conexión. Revisa la señal e intenta otra vez.",
};

export function LoginCaja({ vendedores, errorCarga }: { vendedores: Vendedor[]; errorCarga: string | null }) {
  const [paso, setPaso] = useState<Paso>(
    vendedores.length === 1 ? { tipo: "pin", vendedor: vendedores[0] } : { tipo: "elegir" },
  );
  const reducir = useReducedMotion();

  const transicion = {
    initial: { opacity: 0, x: reducir ? 0 : 24, filter: "blur(4px)" },
    animate: { opacity: 1, x: 0, filter: "blur(0px)" },
    exit: { opacity: 0, x: reducir ? 0 : -16, filter: "blur(4px)" },
    transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] as const },
  };

  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1">
      {/* Panel de marca */}
      <section className="relative flex flex-col items-center justify-center gap-3 overflow-hidden bg-marca px-8 py-10 text-tinta md:py-0">
        <Logo blanco className="w-[min(78%,420px)]" />
        <p className="text-lg font-medium tracking-[0.08em] text-tinta">handmade jewelry</p>
        <p className="etiqueta mt-6 rounded-full bg-tinta/10 px-4 py-2 text-tinta md:absolute md:bottom-10 md:mt-0">
          Caja de feria
        </p>
      </section>

      {/* Acceso */}
      <section className="flex items-center justify-center px-6 py-10 md:px-12">
        <div className="w-full max-w-[440px]">
          <AnimatePresence mode="wait" initial={false}>
            {paso.tipo === "elegir" && (
              <motion.div key="elegir" {...transicion}>
                <ElegirVendedor
                  vendedores={vendedores}
                  errorCarga={errorCarga}
                  onElegir={(v) => setPaso({ tipo: "pin", vendedor: v })}
                  onAdmin={() => setPaso({ tipo: "admin" })}
                />
              </motion.div>
            )}
            {paso.tipo === "pin" && (
              <motion.div key={`pin-${paso.vendedor.id}`} {...transicion}>
                <TecladoPin
                  vendedor={paso.vendedor}
                  puedeVolver={vendedores.length > 1}
                  onVolver={() => setPaso({ tipo: "elegir" })}
                />
              </motion.div>
            )}
            {paso.tipo === "admin" && (
              <motion.div key="admin" {...transicion}>
                <AccesoAdmin onVolver={() => setPaso({ tipo: "elegir" })} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>
    </main>
  );
}

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

function ElegirVendedor({
  vendedores,
  errorCarga,
  onElegir,
  onAdmin,
}: {
  vendedores: Vendedor[];
  errorCarga: string | null;
  onElegir: (v: Vendedor) => void;
  onAdmin: () => void;
}) {
  return (
    <div>
      <h1 className="text-[1.75rem] font-semibold leading-tight text-texto">¿Quién vende hoy?</h1>
      <p className="mt-2 text-base text-suave">Toca tu nombre y escribe tu PIN.</p>

      {errorCarga ? (
        <div className="mt-8 rounded-2xl border border-error/20 bg-error-fondo p-5 text-[0.9375rem] text-error">
          <p className="font-semibold">No se puede mostrar la lista de vendedores.</p>
          <p className="mt-1 text-texto">{errorCarga}</p>
        </div>
      ) : vendedores.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-linea bg-panel p-5 text-[0.9375rem] text-suave">
          Todavía no hay vendedores activos. La administradora puede crearlos desde su acceso.
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {vendedores.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onElegir(v)}
                className="presionable flex min-h-[72px] w-full items-center gap-4 rounded-2xl border border-linea bg-white px-4 text-left hover:border-marca hover:bg-marca-50"
              >
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-marca-100 text-[0.9375rem] font-semibold text-marca-800"
                >
                  {iniciales(v.nombre)}
                </span>
                <span className="text-[1.0625rem] font-medium leading-snug text-texto">{v.nombre}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={onAdmin}
        className="presionable mt-10 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-marca-700 hover:text-marca-900"
      >
        <KeyRound className="size-[18px]" strokeWidth={2} aria-hidden />
        Entrar como administradora
      </button>
    </div>
  );
}

function horaCorta(iso: string) {
  return new Date(iso).toLocaleTimeString("es-NI", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Managua",
  });
}

function TecladoPin({
  vendedor,
  puedeVolver,
  onVolver,
}: {
  vendedor: Vendedor;
  puedeVolver: boolean;
  onVolver: () => void;
}) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [enviando, iniciar] = useTransition();
  const [resultado, setResultado] = useState<Extract<ResultadoLogin, { ok: false }> | null>(null);
  const [sacudida, setSacudida] = useState(0);
  const [ahora, setAhora] = useState(() => Date.now());

  const bloqueadoHasta = resultado?.bloqueadoHasta ? new Date(resultado.bloqueadoHasta).getTime() : 0;
  const bloqueado = bloqueadoHasta > ahora;

  useEffect(() => {
    if (!bloqueadoHasta) return;
    const t = setInterval(() => setAhora(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [bloqueadoHasta]);

  const enviar = useCallback(
    (valor: string) => {
      iniciar(async () => {
        // Sin señal la acción del servidor lanza: se muestra el aviso, no una pantalla rota.
        const r = await entrarConPin(vendedor.id, valor).catch(() => SIN_CONEXION);
        if (r.ok) {
          router.replace("/");
          router.refresh();
          return;
        }
        setResultado(r);
        setPin("");
        setSacudida((n) => n + 1);
        setAhora(Date.now());
      });
    },
    [router, vendedor.id],
  );

  const pulsar = useCallback(
    (digito: string) => {
      if (enviando || bloqueado || pin.length >= LARGO_PIN) return;
      const siguiente = pin + digito;
      setPin(siguiente);
      if (siguiente.length === LARGO_PIN) enviar(siguiente);
    },
    [bloqueado, enviando, enviar, pin],
  );

  const borrar = useCallback(() => {
    if (enviando) return;
    setPin((a) => a.slice(0, -1));
  }, [enviando]);

  // Teclado físico (si la tablet tiene uno conectado).
  const pulsarRef = useRef(pulsar);
  const borrarRef = useRef(borrar);
  useEffect(() => {
    pulsarRef.current = pulsar;
    borrarRef.current = borrar;
  }, [pulsar, borrar]);
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) pulsarRef.current(e.key);
      else if (e.key === "Backspace") borrarRef.current();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  let aviso: string | null = null;
  if (bloqueado) {
    aviso = `Demasiados intentos. Podrás intentar de nuevo a las ${horaCorta(resultado!.bloqueadoHasta!)}`.replace(/\.?$/, ".");
  } else if (resultado) {
    aviso =
      resultado.restantes != null && resultado.restantes > 0 && resultado.mensaje === "PIN incorrecto."
        ? `PIN incorrecto. ${resultado.restantes === 1 ? "Te queda 1 intento" : `Te quedan ${resultado.restantes} intentos`}.`
        : resultado.mensaje;
  }

  return (
    <div className="mx-auto w-full max-w-[340px]">
      {puedeVolver && (
        <button
          type="button"
          onClick={onVolver}
          className="presionable -ml-2 mb-6 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-suave hover:text-texto"
        >
          <ArrowLeft className="size-[18px]" aria-hidden />
          Cambiar de vendedor
        </button>
      )}
      <h1 className="text-[1.75rem] font-semibold leading-tight text-texto">Hola, {vendedor.nombre.split(" ")[0]}</h1>

      <div
        key={sacudida}
        className={`mt-8 flex justify-between px-3 ${sacudida > 0 ? "sacudir" : ""}`}
        role="status"
        aria-label={`${pin.length} de ${LARGO_PIN} dígitos`}
      >
        {Array.from({ length: LARGO_PIN }, (_, i) => (
          <span
            key={i}
            className={`size-4 rounded-full border-2 transition-[background-color,border-color,transform] duration-150 ease-[var(--ease-salida)] ${
              i < pin.length ? "scale-110 border-marca-700 bg-marca-700" : "border-marca-700/35 bg-transparent"
            }`}
          />
        ))}
      </div>

      <p
        aria-live="polite"
        className={`mt-5 min-h-[2.75rem] text-center text-[0.9375rem] leading-snug ${
          aviso ? "text-error" : "text-suave"
        }`}
      >
        {enviando ? (
          <span className="inline-flex items-center gap-2 text-suave">
            <LoaderCircle className="size-4 animate-spin" aria-hidden /> Verificando…
          </span>
        ) : (
          (aviso ?? "Escribe tu PIN de 6 dígitos")
        )}
      </p>

      <div className="mt-3 grid grid-cols-3 gap-3" aria-disabled={bloqueado || enviando}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Tecla key={d} onPress={() => pulsar(d)} disabled={bloqueado || enviando}>
            {d}
          </Tecla>
        ))}
        <span aria-hidden />
        <Tecla onPress={() => pulsar("0")} disabled={bloqueado || enviando}>
          0
        </Tecla>
        <Tecla onPress={borrar} disabled={enviando || pin.length === 0} etiqueta="Borrar último dígito" suave>
          <Delete className="size-6" strokeWidth={1.75} aria-hidden />
        </Tecla>
      </div>
    </div>
  );
}

function Tecla({
  children,
  onPress,
  disabled,
  etiqueta,
  suave = false,
}: {
  children: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  etiqueta?: string;
  suave?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={disabled}
      // pointerdown: el dígito entra al tocar, no al soltar. Se siente inmediato.
      onPointerDown={(e) => {
        if (e.pointerType !== "mouse" || e.button === 0) {
          e.preventDefault();
          onPress();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          onPress();
        }
      }}
      className={`presionable grid h-[72px] place-items-center rounded-2xl text-[1.75rem] font-medium disabled:opacity-40 ${
        suave
          ? "text-suave hover:bg-panel active:bg-marca-50"
          : "bg-panel text-texto hover:bg-marca-50 active:bg-marca-100"
      }`}
    >
      {children}
    </button>
  );
}

function AccesoAdmin({ onVolver }: { onVolver: () => void }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        iniciar(async () => {
          const r = await entrarComoAdmin(String(datos.get("correo")), String(datos.get("contrasena"))).catch(
            () => SIN_CONEXION,
          );
          if (r.ok) {
            router.replace("/");
            router.refresh();
          } else setError(r.mensaje);
        });
      }}
    >
      <button
        type="button"
        onClick={onVolver}
        className="presionable -ml-2 mb-6 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-suave hover:text-texto"
      >
        <ArrowLeft className="size-[18px]" aria-hidden />
        Volver
      </button>
      <h1 className="text-[1.75rem] font-semibold leading-tight text-texto">Administración</h1>
      <p className="mt-2 text-base text-suave">Entra con tu correo y contraseña.</p>

      <label className="mt-8 block">
        <span className="etiqueta text-suave">Correo</span>
        <input
          name="correo"
          type="email"
          autoComplete="username"
          required
          className="mt-2 h-14 w-full rounded-xl border border-linea bg-white px-4 text-[1.0625rem] outline-none transition-[border-color,box-shadow] duration-150 focus:border-marca-700 focus:ring-4 focus:ring-marca-100"
        />
      </label>
      <label className="mt-5 block">
        <span className="etiqueta text-suave">Contraseña</span>
        <input
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          className="mt-2 h-14 w-full rounded-xl border border-linea bg-white px-4 text-[1.0625rem] outline-none transition-[border-color,box-shadow] duration-150 focus:border-marca-700 focus:ring-4 focus:ring-marca-100"
        />
      </label>

      <p aria-live="polite" className="mt-4 min-h-6 text-[0.9375rem] text-error">
        {error}
      </p>

      <button
        type="submit"
        disabled={enviando}
        className="presionable mt-2 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-marca text-[1.0625rem] font-semibold text-tinta hover:bg-marca-hondo disabled:opacity-60"
      >
        {enviando && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        Entrar
      </button>
    </form>
  );
}
