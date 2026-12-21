"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { campoBase } from "@/components/admin/clases";
import { CampoContrasena, EtiquetaCampo } from "@/components/campos";
import { entrarComoAdmin, pedirEnlace, type Resultado } from "../acciones";

type Paso = "entrar" | "recuperar" | "enviado";

const SIN_CONEXION: Extract<Resultado, { ok: false }> = {
  ok: false,
  mensaje: "Sin conexión. Revisa la señal e intenta otra vez.",
};

/** Supabase deja pedir un enlace por minuto a cada cuenta. */
const ESPERA_REENVIO_S = 60;

export function AccesoAdmin({ enlaceVencido }: { enlaceVencido: boolean }) {
  const router = useRouter();
  const [paso, setPaso] = useState<Paso>(enlaceVencido ? "recuperar" : "entrar");
  // El aviso de enlace vencido vale solo hasta que pide uno nuevo.
  const [vencido, setVencido] = useState(enlaceVencido);
  // El correo viaja entre pasos: quien lo escribió para entrar no lo escribe otra vez.
  const [correo, setCorreo] = useState("");
  // Solo se enfoca el primer campo al cambiar de paso, no al abrir la página
  // (en el celular abriría el teclado encima del logo antes de leer nada).
  const [enfocar, setEnfocar] = useState(false);
  const reducir = useReducedMotion();

  const ir = (siguiente: Paso) => {
    setEnfocar(true);
    setPaso(siguiente);
  };

  const transicion = {
    initial: { opacity: 0, x: reducir ? 0 : 24, filter: "blur(4px)" },
    animate: { opacity: 1, x: 0, filter: "blur(0px)" },
    exit: { opacity: 0, x: reducir ? 0 : -16, filter: "blur(4px)" },
    transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] as const },
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={paso} {...transicion}>
        {paso === "entrar" && (
          <Entrar correo={correo} setCorreo={setCorreo} enfocar={enfocar} onOlvido={() => ir("recuperar")} />
        )}
        {paso === "recuperar" && (
          <Recuperar
            correo={correo}
            setCorreo={setCorreo}
            enfocar={enfocar}
            enlaceVencido={vencido}
            onVolver={() => ir("entrar")}
            onEnviado={() => {
              if (vencido) {
                setVencido(false);
                // Quita ?enlace=vencido para que una recarga no vuelva a mostrar el aviso.
                router.replace("/admin/login", { scroll: false });
              }
              ir("enviado");
            }}
          />
        )}
        {paso === "enviado" && <Enviado correo={correo} onVolver={() => ir("entrar")} />}
      </motion.div>
    </AnimatePresence>
  );
}

function Encabezado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-[1.75rem] leading-tight font-semibold text-balance text-texto">{titulo}</h1>
      <p className="mt-2 text-base leading-relaxed text-pretty text-suave">{children}</p>
    </>
  );
}

/** Espacio fijo para el error: al aparecer no empuja el botón ni recentra la columna. */
function Aviso({ mensaje, id }: { mensaje: string | null; id: string }) {
  return (
    <p id={id} aria-live="polite" className="mt-4 flex min-h-12 items-start gap-2 text-[0.9375rem] leading-snug text-error">
      {mensaje && (
        <>
          <CircleAlert className="mt-px size-[18px] shrink-0" strokeWidth={2} aria-hidden />
          <span>{mensaje}</span>
        </>
      )}
    </p>
  );
}

function BotonPrincipal({ enviando, children, textoEnviando }: { enviando: boolean; children: ReactNode; textoEnviando: string }) {
  return (
    <button
      type="submit"
      disabled={enviando}
      aria-busy={enviando}
      className="presionable mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-marca text-[1.0625rem] font-semibold text-tinta hover:bg-marca-hondo disabled:cursor-progress disabled:opacity-70"
    >
      {enviando ? (
        <>
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
          {textoEnviando}
        </>
      ) : (
        children
      )}
    </button>
  );
}

function BotonVolver({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="presionable -ml-2 mb-6 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-suave hover:text-texto"
    >
      <ArrowLeft className="size-[18px]" aria-hidden />
      {children}
    </button>
  );
}

function Entrar({
  correo,
  setCorreo,
  enfocar,
  onOlvido,
}: {
  correo: string;
  setCorreo: (v: string) => void;
  enfocar: boolean;
  onOlvido: () => void;
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const formulario = e.currentTarget;
        const contrasena = String(new FormData(formulario).get("contrasena") ?? "");
        if (!correo.trim() || !contrasena) {
          setError("Escribe tu correo y tu contraseña.");
          (formulario.elements.namedItem(correo.trim() ? "contrasena" : "correo") as HTMLInputElement).focus();
          return;
        }
        setError(null);
        iniciar(async () => {
          const r = await entrarComoAdmin(correo, contrasena).catch(() => SIN_CONEXION);
          if (r.ok) {
            router.replace("/admin");
            router.refresh();
            return;
          }
          setError(r.mensaje);
          const campo = formulario.elements.namedItem("contrasena") as HTMLInputElement;
          campo.select();
        });
      }}
    >
      <Encabezado titulo="Acceso de administración">Entra con tu correo y tu contraseña.</Encabezado>

      <div className="mt-8">
        <EtiquetaCampo htmlFor="correo">Correo</EtiquetaCampo>
        <input
          id="correo"
          name="correo"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          autoFocus={enfocar}
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby="aviso-entrar"
          className={`mt-2 ${campoBase}`}
        />
      </div>

      <div className="mt-5">
        <EtiquetaCampo
          htmlFor="contrasena"
          extra={
            <button
              type="button"
              onClick={onOlvido}
              // 48px de alto para el dedo, sin agrandar la fila de la etiqueta.
              className="presionable -my-3 -mr-2 inline-flex h-12 items-center rounded-lg px-2 text-[0.875rem] font-semibold text-marca-700 hover:text-marca-900"
            >
              ¿La olvidaste?
            </button>
          }
        >
          Contraseña
        </EtiquetaCampo>
        <div className="mt-2">
          <CampoContrasena
            id="contrasena"
            name="contrasena"
            autoComplete="current-password"
            enterKeyHint="go"
            aria-invalid={Boolean(error) || undefined}
            aria-describedby="aviso-entrar"
            onChange={() => error && setError(null)}
          />
        </div>
      </div>

      <BotonPrincipal enviando={enviando} textoEnviando="Entrando…">
        Entrar
      </BotonPrincipal>
      <Aviso id="aviso-entrar" mensaje={error} />
    </form>
  );
}

function Recuperar({
  correo,
  setCorreo,
  enfocar,
  enlaceVencido,
  onVolver,
  onEnviado,
}: {
  correo: string;
  setCorreo: (v: string) => void;
  enfocar: boolean;
  enlaceVencido: boolean;
  onVolver: () => void;
  onEnviado: () => void;
}) {
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!correo.trim()) {
          setError("Escribe el correo de tu cuenta.");
          return;
        }
        setError(null);
        iniciar(async () => {
          const r = await pedirEnlace(correo).catch(() => SIN_CONEXION);
          if (r.ok) onEnviado();
          else setError(r.mensaje);
        });
      }}
    >
      <BotonVolver onClick={onVolver}>Volver</BotonVolver>
      <Encabezado titulo="Recupera tu contraseña">
        Escribe el correo de tu cuenta y te mandamos un enlace para crear una nueva.
      </Encabezado>
      {/* Llegó desde un enlace viejo: se explica arriba, antes de pedirle nada. */}
      {enlaceVencido && (
        <p className="mt-6 flex items-start gap-2 rounded-xl border border-error/20 bg-error-fondo p-4 text-[0.9375rem] leading-snug text-error">
          <CircleAlert className="mt-px size-[18px] shrink-0" strokeWidth={2} aria-hidden />
          <span>
            <span className="font-semibold">Ese enlace ya no sirve.</span>{" "}
            <span className="text-texto">Vence en una hora y se puede usar una sola vez. Pide uno nuevo.</span>
          </span>
        </p>
      )}

      <div className="mt-8">
        <EtiquetaCampo htmlFor="correo-recuperar">Correo</EtiquetaCampo>
        <input
          id="correo-recuperar"
          name="correo"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          autoFocus={enfocar}
          value={correo}
          onChange={(e) => {
            setCorreo(e.target.value);
            if (error) setError(null);
          }}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby="aviso-recuperar"
          className={`mt-2 ${campoBase}`}
        />
      </div>

      <BotonPrincipal enviando={enviando} textoEnviando="Enviando…">
        Enviar enlace
      </BotonPrincipal>
      <Aviso id="aviso-recuperar" mensaje={error} />
    </form>
  );
}

function Enviado({ correo, onVolver }: { correo: string; onVolver: () => void }) {
  const [enviando, iniciar] = useTransition();
  const [restante, setRestante] = useState(ESPERA_REENVIO_S);
  const [error, setError] = useState<string | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  // El botón que tenía el foco desapareció: el foco pasa al título para que el lector de pantalla lo anuncie.
  useEffect(() => titulo.current?.focus(), []);

  useEffect(() => {
    if (restante <= 0) return;
    const t = setTimeout(() => setRestante((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [restante]);

  return (
    <div>
      <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-marca-100 text-marca-800">
        <MailCheck className="size-7" strokeWidth={1.75} />
      </span>
      <h1
        ref={titulo}
        tabIndex={-1}
        className="mt-6 text-[1.75rem] leading-tight font-semibold text-balance text-texto outline-none"
      >
        Revisa tu correo
      </h1>
      <p className="mt-2 text-base leading-relaxed text-pretty text-suave">
        Si <span className="font-semibold break-all text-texto">{correo.trim()}</span> es una cuenta de
        administración, te llegará un enlace para crear una contraseña nueva. Sirve una sola vez y vence en una hora.
      </p>

      <div className="mt-8 rounded-2xl border border-linea bg-panel p-5">
        <p className="text-[0.9375rem] font-semibold text-texto">¿No llegó?</p>
        <p className="mt-1 text-[0.9375rem] leading-snug text-suave">
          Puede tardar un par de minutos. Busca también en «Spam» o «Promociones».
        </p>
        <button
          type="button"
          disabled={restante > 0 || enviando}
          onClick={() =>
            iniciar(async () => {
              const r = await pedirEnlace(correo).catch(() => SIN_CONEXION);
              if (r.ok) {
                setError(null);
                setRestante(ESPERA_REENVIO_S);
              } else setError(r.mensaje);
            })
          }
          className="presionable mt-4 inline-flex h-12 items-center gap-2 rounded-xl border border-linea bg-white px-4 text-[0.9375rem] font-semibold text-marca-700 hover:border-marca hover:bg-marca-50 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-transparent disabled:px-0 disabled:font-medium disabled:text-suave"
        >
          {enviando && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
          {restante > 0 ? (
            <span className="numeros">Puedes pedir otro en {restante} s</span>
          ) : enviando ? (
            "Enviando…"
          ) : (
            "Enviar otro enlace"
          )}
        </button>
        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 text-[0.9375rem] leading-snug text-error">
            <CircleAlert className="mt-px size-[18px] shrink-0" aria-hidden />
            {error}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onVolver}
        className="presionable mt-6 -ml-2 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-semibold text-marca-700 hover:text-marca-900"
      >
        <ArrowLeft className="size-[18px]" aria-hidden />
        Volver a entrar
      </button>
    </div>
  );
}

/** Enlace de regreso al acceso de vendedores, para cuando la admin está en la tablet. */
export function VolverALaCaja() {
  return (
    <Link
      href="/login"
      className="presionable -ml-2 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-[0.9375rem] font-medium text-suave hover:text-texto"
    >
      <ArrowLeft className="size-[18px]" aria-hidden />
      Volver a la caja
    </Link>
  );
}
