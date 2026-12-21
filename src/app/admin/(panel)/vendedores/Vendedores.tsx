"use client";
import { ChevronDown, Dices, LoaderCircle, Plus, UserRound } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { botonBorde, botonPeligroTexto, botonPrimario, botonTexto, campo } from "@/components/admin/clases";
import { Aviso, Vacio } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { Persona } from "@/lib/admin/datos";
import { LARGO_PIN } from "@/lib/reglas";
import { cambiarNombre, cambiarPin, crearVendedor, desactivarVendedor, reactivarVendedor } from "../acciones/vendedores";

/** PIN al azar que no sea obvio (sin seis iguales ni escaleras). */
function pinAlAzar(): string {
  const numeros = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(numeros);
    const pin = String(numeros[0] % 1_000_000).padStart(6, "0");
    if (/^(\d)\1{5}$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) continue;
    return pin;
  }
}

/** Campo de PIN visible (la admin se lo dicta al vendedor), 6 dígitos, teclado numérico. */
function CampoPin({ id, valor, onCambio, autoFocus }: { id: string; valor: string; onCambio: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex gap-2">
      <input
        id={id}
        className={`${campo} numeros max-w-52 text-[1.375rem] font-semibold tracking-[0.3em]`}
        value={valor}
        onChange={(e) => onCambio(e.target.value.replace(/\D/g, "").slice(0, LARGO_PIN))}
        inputMode="numeric"
        autoComplete="off"
        maxLength={LARGO_PIN}
        placeholder="••••••"
        autoFocus={autoFocus}
        aria-describedby={`${id}-ayuda`}
      />
      <button type="button" className={`${botonBorde} h-14`} onClick={() => onCambio(pinAlAzar())}>
        <Dices className="size-[18px]" aria-hidden />
        Al azar
      </button>
    </div>
  );
}

export function Vendedores({ personas, miId }: { personas: Persona[]; miId: string }) {
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const vendedores = personas.filter((p) => p.rol === "vendedor");
  const activos = vendedores.filter((p) => p.activo);
  const inactivos = vendedores.filter((p) => !p.activo);
  const admins = personas.filter((p) => p.rol === "admin");

  return (
    <div>
      <button type="button" className={botonPrimario} onClick={() => setNuevo(true)} disabled={nuevo}>
        <Plus className="size-5" aria-hidden />
        Nuevo vendedor
      </button>
      {nuevo && <NuevoVendedor onListo={() => setNuevo(false)} />}

      <section className="mt-8" aria-labelledby="titulo-activos">
        <h2 id="titulo-activos" className="text-[1.0625rem] font-semibold text-texto">
          Pueden vender <span className="numeros font-medium text-suave">({activos.length})</span>
        </h2>
        {activos.length === 0 ? (
          <div className="mt-3">
            <Vacio titulo="Nadie puede vender todavía">Da de alta a cada vendedor con su nombre y un PIN de 6 dígitos. En la tablet elige su nombre y escribe el PIN.</Vacio>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
            {activos.map((p) => (
              <FilaVendedor key={p.id} persona={p} abierta={abierto === p.id} onAlternar={() => setAbierto((a) => (a === p.id ? null : p.id))} />
            ))}
          </ul>
        )}
      </section>

      {inactivos.length > 0 && (
        <section className="mt-10" aria-labelledby="titulo-inactivos">
          <h2 id="titulo-inactivos" className="text-[1.0625rem] font-semibold text-texto">
            Desactivados <span className="numeros font-medium text-suave">({inactivos.length})</span>
          </h2>
          <p className="mt-1 text-[0.875rem] text-suave">No aparecen en la tablet ni pueden cobrar. Sus ventas siguen en el historial.</p>
          <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
            {inactivos.map((p) => (
              <FilaVendedor key={p.id} persona={p} abierta={abierto === p.id} onAlternar={() => setAbierto((a) => (a === p.id ? null : p.id))} />
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="titulo-admins">
        <h2 id="titulo-admins" className="text-[1.0625rem] font-semibold text-texto">
          Administración
        </h2>
        <p className="mt-1 text-[0.875rem] text-suave">Entran con correo y contraseña. Sus cuentas se manejan fuera del panel.</p>
        <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
          {admins.map((p) => (
            <li key={p.id} className="flex min-h-16 items-center gap-3 px-4 py-3">
              <UserRound className="size-5 shrink-0 text-marca-700" aria-hidden />
              <span className={`flex-1 text-[0.9375rem] font-medium ${p.activo ? "text-texto" : "text-suave line-through"}`}>{p.nombre}</span>
              {p.id === miId && <span className="etiqueta rounded-full bg-marca-100 px-2.5 py-1 text-marca-800">Tú</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function NuevoVendedor({ onListo }: { onListo: () => void }) {
  const [nombre, setNombre] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ nombre: string; pin: string } | null>(null);
  const [enviando, iniciar] = useTransition();

  if (creado) {
    return (
      <div className="mt-4 max-w-xl space-y-4 rounded-2xl border border-marca-200 bg-marca-50 p-5" role="status">
        <p className="text-[1.0625rem] font-semibold text-texto">{creado.nombre} ya puede vender</p>
        <p className="text-[0.9375rem] leading-relaxed text-texto">
          Díctale su PIN. No se guarda en ningún lado: si lo olvida, le pones uno nuevo.
        </p>
        <p className="numeros text-[2.25rem] leading-none font-semibold tracking-[0.3em] text-tinta">{creado.pin}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={botonPrimario}
            onClick={() => {
              setCreado(null);
              setNombre("");
              setPin("");
            }}
          >
            Dar de alta a otro
          </button>
          <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
            Listo
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="mt-4 max-w-xl space-y-4 rounded-2xl border border-linea bg-panel p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (pin.length !== 6) return setError("El PIN tiene exactamente 6 dígitos.");
        setError(null);
        iniciar(async () => {
          const r = await crearVendedor(nombre, pin);
          if (!r.ok) return setError(r.mensaje);
          setCreado({ nombre: nombre.trim(), pin });
        });
      }}
    >
      <div className="space-y-1.5">
        <EtiquetaCampo htmlFor="nuevo-nombre">Nombre (así aparece en la tablet)</EtiquetaCampo>
        <input id="nuevo-nombre" className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} autoFocus placeholder="Ana López" />
      </div>
      <div className="space-y-1.5">
        <EtiquetaCampo htmlFor="nuevo-pin">PIN de 6 dígitos</EtiquetaCampo>
        <CampoPin id="nuevo-pin" valor={pin} onCambio={setPin} />
        <p id="nuevo-pin-ayuda" className="text-[0.8125rem] text-suave">
          Lo verás una sola vez para dictárselo.
        </p>
      </div>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Dar de alta
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function FilaVendedor({ persona: p, abierta, onAlternar }: { persona: Persona; abierta: boolean; onAlternar: () => void }) {
  const idPanel = useId();
  return (
    <li>
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={abierta}
        aria-controls={idPanel}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-marca-50/60"
      >
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold ${
            p.activo ? "bg-marca-100 text-marca-800" : "bg-panel text-suave"
          }`}
          aria-hidden
        >
          {p.nombre
            .split(/\s+/)
            .slice(0, 2)
            .map((s) => s[0])
            .join("")
            .toUpperCase()}
        </span>
        <span className={`flex-1 truncate text-[1rem] font-medium ${p.activo ? "text-texto" : "text-suave"}`}>{p.nombre}</span>
        <span className="text-[0.875rem] font-medium text-marca-700">{p.activo ? "Editar" : "Reactivar"}</span>
        <ChevronDown className={`size-5 shrink-0 text-suave transition-transform duration-200 ${abierta ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {abierta && (
        <div id={idPanel} className="border-t border-linea bg-panel/50 px-4 py-5">
          {p.activo ? <EditarVendedor persona={p} onListo={onAlternar} /> : <Reactivar persona={p} onListo={onAlternar} />}
        </div>
      )}
    </li>
  );
}

function EditarVendedor({ persona: p, onListo }: { persona: Persona; onListo: () => void }) {
  const [nombre, setNombre] = useState(p.nombre);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pinNuevo, setPinNuevo] = useState<string | null>(null);
  const [desactivar, setDesactivar] = useState(false);
  const [enviando, iniciar] = useTransition();

  const ejecutar = (hacer: () => Promise<{ ok: boolean; mensaje?: string }>, exito: () => void) => {
    setError(null);
    iniciar(async () => {
      const r = await hacer();
      if (!r.ok) return setError(r.mensaje ?? "No se pudo guardar.");
      exito();
    });
  };

  return (
    <div className="grid max-w-3xl gap-6 md:grid-cols-2">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar(() => cambiarNombre(p.id, nombre), () => toast.success("Nombre guardado."));
        }}
      >
        <div className="space-y-1.5">
          <EtiquetaCampo htmlFor={`nombre-${p.id}`}>Nombre</EtiquetaCampo>
          <input id={`nombre-${p.id}`} className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} />
        </div>
        <button type="submit" disabled={enviando || nombre.trim() === p.nombre} className={botonBorde}>
          Guardar nombre
        </button>
      </form>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (pin.length !== 6) return setError("El PIN tiene exactamente 6 dígitos.");
          const elegido = pin;
          ejecutar(
            () => cambiarPin(p.id, elegido),
            () => {
              setPinNuevo(elegido);
              setPin("");
            },
          );
        }}
      >
        <div className="space-y-1.5">
          <EtiquetaCampo htmlFor={`pin-${p.id}`}>PIN nuevo</EtiquetaCampo>
          <CampoPin id={`pin-${p.id}`} valor={pin} onCambio={setPin} />
          <p id={`pin-${p.id}-ayuda`} className="text-[0.8125rem] text-suave">
            Si lo olvidó o quedó bloqueado. El anterior deja de servir.
          </p>
        </div>
        {pinNuevo && (
          <p className="rounded-xl bg-marca-50 px-3 py-2.5 text-[0.9375rem] text-marca-900" role="status">
            PIN cambiado: <span className="numeros font-semibold tracking-[0.2em]">{pinNuevo}</span>
          </p>
        )}
        <button type="submit" disabled={enviando || pin.length !== 6} className={botonBorde}>
          Cambiar PIN
        </button>
      </form>

      <div className="md:col-span-2">
        <Aviso>{error}</Aviso>
        <div className="mt-3 border-t border-linea pt-4">
          {!desactivar ? (
            <button type="button" className={`${botonPeligroTexto} -ml-3`} onClick={() => setDesactivar(true)}>
              Desactivar a {p.nombre.split(" ")[0]}
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-[0.9375rem] leading-snug text-texto">
                Pierde el acceso al instante, aunque tenga la tablet abierta. Para que vuelva a vender, lo reactivas con un PIN nuevo.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={enviando}
                  className="presionable inline-flex h-12 items-center gap-2 rounded-xl bg-error px-4 text-[0.9375rem] font-semibold text-white hover:bg-error/90"
                  onClick={() =>
                    ejecutar(
                      () => desactivarVendedor(p.id),
                      () => {
                        toast.success(`${p.nombre} quedó desactivado.`);
                        onListo();
                      },
                    )
                  }
                >
                  {enviando ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : null}
                  Sí, desactivar
                </button>
                <button type="button" className={`${botonTexto} text-suave`} onClick={() => setDesactivar(false)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Reactivar({ persona: p, onListo }: { persona: Persona; onListo: () => void }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (pin.length !== 6) return setError("Ponle un PIN nuevo de 6 dígitos.");
        setError(null);
        const elegido = pin;
        iniciar(async () => {
          const r = await reactivarVendedor(p.id, elegido);
          if (!r.ok) return setError(r.mensaje);
          toast.success(`${p.nombre} puede vender de nuevo. Su PIN: ${elegido}`, { duration: 10000 });
          onListo();
        });
      }}
    >
      <div className="space-y-1.5">
        <EtiquetaCampo htmlFor={`pin-r-${p.id}`}>PIN nuevo</EtiquetaCampo>
        <CampoPin id={`pin-r-${p.id}`} valor={pin} onCambio={setPin} autoFocus />
        <p id={`pin-r-${p.id}-ayuda`} className="text-[0.8125rem] text-suave">
          Al reactivar se pone un PIN nuevo: el anterior ya no sirve.
        </p>
      </div>
      <Aviso>{error}</Aviso>
      <button type="submit" disabled={enviando || pin.length !== 6} className={botonPrimario}>
        {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
        Reactivar
      </button>
    </form>
  );
}
