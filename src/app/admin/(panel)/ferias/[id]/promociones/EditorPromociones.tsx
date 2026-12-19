"use client";
import { Check, Copy, LoaderCircle, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { botonBorde, botonPeligroTexto, botonPrimario, botonTexto, campo, campoFila } from "@/components/admin/clases";
import { CampoMonto } from "@/components/admin/CampoMonto";
import { Aviso, ChipPromo, Vacio } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { PromocionAdmin, ProductoFeria } from "@/lib/admin/datos";
import { fechaCorta, rangoFechas } from "@/lib/admin/formato";
import { aCentavos, aTextoEditable, formatoCordobas } from "@/lib/dinero";
import { normalizar } from "@/lib/venta/textos";
import { borrarPromocion, cambiarActivaPromocion, copiarPromociones, guardarPromocion } from "../../../acciones/promociones";

type Origen = { id: string; nombre: string; fechaInicio: string; fechaFin: string };
type Dia = { id: string; fecha: string };
type Tipo = PromocionAdmin["tipo"];

function etiqueta(p: Pick<PromocionAdmin, "tipo" | "lleva" | "paga" | "porcentaje" | "precioEspecial">) {
  if (p.tipo === "nxm") return `${p.lleva}x${p.paga}`;
  if (p.tipo === "porcentaje") return `−${p.porcentaje}%`;
  return formatoCordobas(p.precioEspecial ?? 0, { corto: true });
}

function explicacion(tipo: Tipo, lleva: number, paga: number, porcentaje: string, precio: string) {
  if (tipo === "nxm") {
    const gratis = lleva - paga;
    if (!(lleva >= 2 && paga >= 1 && paga < lleva)) return "Elige cuántas lleva y cuántas paga.";
    return `Por cada ${lleva} piezas de la promoción (pueden ser distintas), ${gratis === 1 ? "la más barata sale gratis" : `las ${gratis} más baratas salen gratis`}.`;
  }
  if (tipo === "porcentaje") return porcentaje ? `Cada pieza de la promoción baja ${porcentaje}% de su precio.` : "Escribe el porcentaje de descuento.";
  return precio ? `Cada pieza de la promoción se cobra a C$${precio}.` : "Escribe el precio especial por pieza.";
}

export function EditorPromociones({
  feriaId,
  promociones,
  productos,
  dias,
  origenes,
}: {
  feriaId: string;
  promociones: PromocionAdmin[];
  productos: ProductoFeria[];
  dias: Dia[];
  origenes: Origen[];
}) {
  const [editando, setEditando] = useState<string | "nueva" | null>(null);
  const [copiando, setCopiando] = useState(false);
  const nombreProducto = new Map(productos.map((p) => [p.id, p]));

  return (
    <div>
      <p className="max-w-2xl text-[0.9375rem] leading-relaxed text-suave">
        Las promociones se aplican solas en la caja. Un producto solo puede tener una promoción activa por día: si dos chocan, el sistema no te deja
        guardar.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className={botonPrimario} onClick={() => setEditando("nueva")} disabled={editando === "nueva"}>
          <Plus className="size-5" aria-hidden />
          Nueva promoción
        </button>
        {origenes.length > 0 && (
          <button type="button" className={botonBorde} aria-expanded={copiando} onClick={() => setCopiando((c) => !c)}>
            <Copy className="size-[18px]" aria-hidden />
            Copiar de otra feria
          </button>
        )}
      </div>

      {copiando && <CopiarPromos feriaId={feriaId} origenes={origenes} onListo={() => setCopiando(false)} />}
      {editando === "nueva" && (
        <div className="mt-4">
          <FormPromo feriaId={feriaId} productos={productos} dias={dias} onListo={() => setEditando(null)} />
        </div>
      )}

      {promociones.length === 0 ? (
        editando !== "nueva" && (
          <div className="mt-6">
            <Vacio titulo="Esta feria no tiene promociones">
              Es lo normal. Si hay una, por ejemplo 2x1 en pulseras o 10% en aretes, créala aquí y la caja la aplicará sola.
            </Vacio>
          </div>
        )
      ) : (
        <ul className="mt-6 space-y-3">
          {promociones.map((p) =>
            editando === p.id ? (
              <li key={p.id}>
                <FormPromo feriaId={feriaId} productos={productos} dias={dias} promo={p} onListo={() => setEditando(null)} />
              </li>
            ) : (
              <FilaPromo key={p.id} promo={p} dias={dias} nombreProducto={nombreProducto} onEditar={() => setEditando(p.id)} />
            ),
          )}
        </ul>
      )}
    </div>
  );
}

function FilaPromo({
  promo: p,
  dias,
  nombreProducto,
  onEditar,
}: {
  promo: PromocionAdmin;
  dias: Dia[];
  nombreProducto: Map<string, ProductoFeria>;
  onEditar: () => void;
}) {
  const [enviando, iniciar] = useTransition();
  const [borrar, setBorrar] = useState(false);
  const fechas = dias.filter((d) => p.dias.includes(d.id)).map((d) => fechaCorta(d.fecha));
  const productos = p.productos.map((id) => nombreProducto.get(id)).filter(Boolean) as ProductoFeria[];

  return (
    <li className={`rounded-2xl border border-linea p-4 ${p.activa ? "bg-white" : "bg-panel/60"}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-2">
            <ChipPromo>{etiqueta(p)}</ChipPromo>
            <p className={`text-[1.0625rem] font-semibold ${p.activa ? "text-texto" : "text-suave"}`}>{p.nombre}</p>
          </div>
          <p className="mt-1.5 text-[0.875rem] leading-snug text-suave">
            {p.alcance === "todo_catalogo"
              ? "Todo el catálogo"
              : productos.length <= 3
                ? productos.map((x) => x.nombre).join(", ") || "Sin productos"
                : `${productos.slice(0, 2).map((x) => x.nombre).join(", ")} y ${productos.length - 2} más`}
            {" · "}
            {fechas.length ? fechas.join(", ") : "Todos los días"}
          </p>
          {p.usada && <p className="mt-1 text-[0.8125rem] text-suave">Ya se usó en ventas.</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            role="switch"
            aria-checked={p.activa}
            aria-label={`${p.nombre}: ${p.activa ? "activa" : "desactivada"}`}
            disabled={enviando}
            onClick={() =>
              iniciar(async () => {
                const r = await cambiarActivaPromocion(p.id, !p.activa);
                if (!r.ok) toast.error(r.mensaje);
              })
            }
            className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-2.5 text-[0.875rem] font-medium text-suave hover:bg-marca-50"
          >
            <span className={`relative h-6 w-10 rounded-full transition-colors duration-150 ${p.activa ? "bg-marca-700" : "bg-linea"}`} aria-hidden>
              <span
                className={`absolute top-0.5 left-0 size-5 rounded-full bg-white transition-transform duration-200 ease-[var(--ease-salida)] ${
                  p.activa ? "translate-x-[18px]" : "translate-x-0.5"
                }`}
              />
            </span>
            <span className="w-[5.5rem] text-left">{p.activa ? "Activa" : "Desactivada"}</span>
          </button>
          <button type="button" className={`${botonTexto} px-2.5`} onClick={onEditar} aria-label={`Editar ${p.nombre}`}>
            <Pencil className="size-[18px]" aria-hidden />
          </button>
          {p.usada && (
            <span className={`${botonPeligroTexto} invisible px-2.5`} aria-hidden>
              <Trash2 className="size-[18px]" />
            </span>
          )}
          {!p.usada &&
            (borrar ? (
              <button
                type="button"
                disabled={enviando}
                onBlur={() => setBorrar(false)}
                className="presionable inline-flex h-12 items-center rounded-xl bg-error px-3 text-[0.875rem] font-semibold text-white"
                onClick={() =>
                  iniciar(async () => {
                    const r = await borrarPromocion(p.id);
                    if (!r.ok) {
                      toast.error(r.mensaje);
                      setBorrar(false);
                    }
                  })
                }
              >
                ¿Borrar?
              </button>
            ) : (
              <button type="button" className={`${botonPeligroTexto} px-2.5`} onClick={() => setBorrar(true)} aria-label={`Borrar ${p.nombre}`}>
                <Trash2 className="size-[18px]" aria-hidden />
              </button>
            ))}
        </div>
      </div>
    </li>
  );
}

const TIPOS: { tipo: Tipo; texto: string }[] = [
  { tipo: "nxm", texto: "Lleva y paga menos" },
  { tipo: "porcentaje", texto: "Porcentaje" },
  { tipo: "precio_especial", texto: "Precio especial" },
];

/** Control segmentado de 48px: la opción elegida en blanco con borde, el resto en panel. */
function Segmentado<T extends string>({
  opciones,
  valor,
  onCambio,
  etiquetaGrupo,
  deshabilitado,
}: {
  opciones: { valor: T; texto: string; deshabilitada?: boolean }[];
  valor: T;
  onCambio: (v: T) => void;
  etiquetaGrupo: string;
  deshabilitado?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={etiquetaGrupo} className="inline-flex flex-wrap gap-1 rounded-xl bg-panel p-1">
      {opciones.map((o) => {
        const elegido = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={elegido}
            disabled={deshabilitado || o.deshabilitada}
            onClick={() => onCambio(o.valor)}
            className={`presionable inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-[0.9375rem] font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
              elegido ? "bg-white text-texto ring-1 ring-marca-700" : "text-suave hover:text-texto"
            }`}
          >
            {elegido && <Check className="size-4 text-marca-700" aria-hidden />}
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

function FormPromo({
  feriaId,
  productos,
  dias,
  promo,
  onListo,
}: {
  feriaId: string;
  productos: ProductoFeria[];
  dias: Dia[];
  promo?: PromocionAdmin;
  onListo: () => void;
}) {
  const congelada = promo?.usada ?? false;
  const [nombre, setNombre] = useState(promo?.nombre ?? "");
  const [tipo, setTipo] = useState<Tipo>(promo?.tipo ?? "nxm");
  const [lleva, setLleva] = useState(promo?.lleva ?? 2);
  const [paga, setPaga] = useState(promo?.paga ?? 1);
  const [porcentaje, setPorcentaje] = useState(promo?.porcentaje != null ? String(promo.porcentaje) : "");
  const [precio, setPrecio] = useState(promo?.precioEspecial != null ? aTextoEditable(promo.precioEspecial) : "");
  const [alcance, setAlcance] = useState<PromocionAdmin["alcance"]>(promo?.alcance ?? "productos");
  const [elegidos, setElegidos] = useState<Set<string>>(new Set(promo?.productos ?? []));
  const [diasElegidos, setDiasElegidos] = useState<Set<string>>(new Set(promo?.dias ?? []));
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const q = normalizar(busqueda);
  const visibles = q ? productos.filter((p) => normalizar(p.codigo).includes(q) || normalizar(p.nombre).includes(q)) : productos;
  const todosDias = diasElegidos.size === 0;

  const alternarProducto = (id: string) =>
    setElegidos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const alternarDia = (id: string) =>
    setDiasElegidos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      // Elegir todos es lo mismo que "todos los días".
      return n.size === dias.length ? new Set() : n;
    });

  const guardar = () => {
    const porcentajeNum = porcentaje.trim() ? Number(porcentaje.replace(",", ".")) : null;
    const precioCentavos = precio.trim() ? aCentavos(precio) : null;
    setError(null);
    iniciar(async () => {
      const r = await guardarPromocion(feriaId, promo?.id ?? null, {
        nombre,
        tipo,
        alcance: tipo === "precio_especial" ? "productos" : alcance,
        lleva: tipo === "nxm" ? lleva : null,
        paga: tipo === "nxm" ? paga : null,
        porcentaje: tipo === "porcentaje" && Number.isFinite(porcentajeNum) ? porcentajeNum : null,
        precioEspecial: tipo === "precio_especial" ? precioCentavos : null,
        activa: promo?.activa ?? true,
        productos: [...elegidos],
        dias: [...diasElegidos],
      });
      if (!r.ok) return setError(r.mensaje);
      toast.success(promo ? "Promoción guardada." : "Promoción creada. Ya se aplica en la caja.");
      onListo();
    });
  };

  return (
    <form
      className="space-y-6 rounded-2xl border border-marca-200 bg-white p-4 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <p className="text-[1.1875rem] font-semibold text-texto">{promo ? "Editar promoción" : "Nueva promoción"}</p>

      <div className="max-w-lg space-y-1.5">
        <EtiquetaCampo htmlFor="promo-nombre">Nombre (lo ve el vendedor)</EtiquetaCampo>
        <input
          id="promo-nombre"
          className={campo}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={80}
          placeholder="2x1 en pulseras"
          autoFocus={!promo}
        />
      </div>

      {congelada && (
        <Aviso tono="info">Ya se usó en ventas: su regla queda fija. Puedes cambiar el nombre, los productos y los días, o desactivarla y crear otra.</Aviso>
      )}

      <fieldset className="space-y-3" disabled={congelada}>
        <legend className="etiqueta text-suave">Tipo</legend>
        <Segmentado
          etiquetaGrupo="Tipo de promoción"
          opciones={TIPOS.map((t) => ({ valor: t.tipo, texto: t.texto }))}
          valor={tipo}
          onCambio={(t) => {
            setTipo(t);
            if (t === "precio_especial") setAlcance("productos");
          }}
          deshabilitado={congelada}
        />
        <div className="flex flex-wrap items-end gap-4 pt-1">
          {tipo === "nxm" && (
            <>
              <Numero id="lleva" texto="Lleva" valor={lleva} min={2} max={20} onCambio={(v) => { setLleva(v); if (paga >= v) setPaga(v - 1); }} />
              <Numero id="paga" texto="Paga" valor={paga} min={1} max={lleva - 1} onCambio={setPaga} />
              <div className="flex gap-2 pb-1">
                {[[2, 1], [3, 2]].map(([l, p]) => (
                  <button
                    key={`${l}x${p}`}
                    type="button"
                    onClick={() => {
                      setLleva(l);
                      setPaga(p);
                    }}
                    className={`presionable inline-flex h-12 items-center rounded-xl border px-3 text-[0.9375rem] font-semibold ${
                      lleva === l && paga === p ? "border-oro bg-oro-fondo text-oro" : "border-linea text-suave hover:border-oro-linea hover:text-oro"
                    }`}
                  >
                    {l}x{p}
                  </button>
                ))}
              </div>
            </>
          )}
          {tipo === "porcentaje" && (
            <div className="w-40 space-y-1.5">
              <EtiquetaCampo htmlFor="porcentaje">Descuento</EtiquetaCampo>
              <div className="relative">
                <input
                  id="porcentaje"
                  inputMode="decimal"
                  className={`${campo} numeros pr-10 font-semibold`}
                  value={porcentaje}
                  onChange={(e) => setPorcentaje(e.target.value)}
                  placeholder="10"
                />
                <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-semibold text-suave" aria-hidden>
                  %
                </span>
              </div>
            </div>
          )}
          {tipo === "precio_especial" && (
            <div className="w-48 space-y-1.5">
              <EtiquetaCampo htmlFor="precio-especial">Precio por pieza</EtiquetaCampo>
              <CampoMonto id="precio-especial" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="500" />
            </div>
          )}
        </div>
        <p className="text-[0.9375rem] text-texto">{explicacion(tipo, lleva, paga, porcentaje, precio)}</p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="etiqueta text-suave">Aplica a</legend>
        <Segmentado
          etiquetaGrupo="A qué productos aplica"
          opciones={[
            { valor: "productos", texto: "Productos elegidos" },
            { valor: "todo_catalogo", texto: "Todo el catálogo", deshabilitada: tipo === "precio_especial" },
          ]}
          valor={alcance}
          onCambio={setAlcance}
          deshabilitado={congelada}
        />
        {alcance === "productos" && (
          <div className="rounded-2xl border border-linea">
            <div className="flex flex-wrap items-center gap-2 border-b border-linea p-3">
              <div className="relative min-w-0 flex-1 basis-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-suave" aria-hidden />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar producto"
                  aria-label="Buscar producto para la promoción"
                  className={`${campoFila} bg-panel pl-10 focus:bg-white`}
                />
              </div>
              <span className="numeros px-1 text-[0.875rem] font-semibold text-marca-800">
                {elegidos.size} {elegidos.size === 1 ? "elegido" : "elegidos"}
              </span>
              <button type="button" className={botonTexto} onClick={() => setElegidos((s) => new Set([...s, ...visibles.map((p) => p.id)]))}>
                Elegir {q ? "estos" : "todos"}
              </button>
              {elegidos.size > 0 && (
                <button type="button" className={`${botonTexto} text-suave`} onClick={() => setElegidos(new Set())}>
                  Ninguno
                </button>
              )}
            </div>
            {productos.length === 0 ? (
              <p className="px-4 py-6 text-center text-[0.9375rem] text-suave">El catálogo de esta feria está vacío. Agrega productos primero.</p>
            ) : (
              <ul className="max-h-80 divide-y divide-linea overflow-y-auto overscroll-contain">
                {visibles.map((p) => {
                  const marcado = elegidos.has(p.id);
                  return (
                    <li key={p.id}>
                      <label className={`flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 ${marcado ? "bg-marca-50" : "hover:bg-marca-50/50"}`}>
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() => alternarProducto(p.id)}
                          className="size-5 shrink-0 accent-[var(--color-marca-700)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.8125rem] font-semibold tracking-[0.04em] text-marca-700">{p.codigo}</span>
                          <span className="block truncate text-[0.9375rem] text-texto">
                            {p.nombre}
                            {!p.activo && <span className="text-suave"> · oculto en caja</span>}
                          </span>
                        </span>
                        <span className="numeros shrink-0 text-[0.9375rem] font-semibold">{formatoCordobas(p.precio)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </fieldset>

      {dias.length > 1 && (
        <fieldset className="space-y-3">
          <legend className="etiqueta text-suave">Días</legend>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={todosDias}
              onClick={() => setDiasElegidos(new Set())}
              className={`presionable inline-flex h-12 items-center gap-1.5 rounded-xl border px-4 text-[0.9375rem] font-semibold ${
                todosDias ? "border-marca-700 bg-marca-50 text-marca-900" : "border-linea text-suave hover:border-marca"
              }`}
            >
              {todosDias && <Check className="size-4" aria-hidden />}
              Todos los días
            </button>
            {dias.map((d) => {
              const marcado = diasElegidos.has(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={marcado}
                  onClick={() => alternarDia(d.id)}
                  className={`presionable inline-flex h-12 items-center gap-1.5 rounded-xl border px-4 text-[0.9375rem] font-semibold ${
                    marcado ? "border-marca-700 bg-marca-50 text-marca-900" : "border-linea text-suave hover:border-marca"
                  }`}
                >
                  {marcado && <Check className="size-4" aria-hidden />}
                  {fechaCorta(d.fecha)}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {promo ? "Guardar promoción" : "Crear promoción"}
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Número con − y + de 48px (más fácil al dedo que un campo de texto). */
function Numero({ id, texto, valor, min, max, onCambio }: { id: string; texto: string; valor: number; min: number; max: number; onCambio: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <EtiquetaCampo htmlFor={id}>{texto}</EtiquetaCampo>
      <div className="flex h-14 items-center rounded-xl border border-linea bg-white">
        <button type="button" className="presionable grid size-12 place-items-center rounded-l-xl text-[1.25rem] font-semibold text-marca-700 hover:bg-marca-50 disabled:text-suave/50" onClick={() => onCambio(valor - 1)} disabled={valor <= min} aria-label={`${texto}: uno menos`}>
          −
        </button>
        <output id={id} className="numeros w-10 text-center text-[1.25rem] font-semibold text-texto" aria-live="polite">
          {valor}
        </output>
        <button type="button" className="presionable grid size-12 place-items-center rounded-r-xl text-[1.25rem] font-semibold text-marca-700 hover:bg-marca-50 disabled:text-suave/50" onClick={() => onCambio(valor + 1)} disabled={valor >= max} aria-label={`${texto}: uno más`}>
          +
        </button>
      </div>
    </div>
  );
}

function CopiarPromos({ feriaId, origenes, onListo }: { feriaId: string; origenes: Origen[]; onListo: () => void }) {
  const [origen, setOrigen] = useState(origenes[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <form
      className="mt-4 space-y-4 rounded-2xl border border-linea bg-panel p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await copiarPromociones(feriaId, origen);
          if (!r.ok) return setError(r.mensaje);
          toast.success(r.datos ? `${r.datos === 1 ? "1 promoción copiada" : `${r.datos} promociones copiadas`}. Revisa sus días.` : "Esa feria no tiene promociones activas.");
          onListo();
        });
      }}
    >
      <div className="max-w-lg space-y-1.5">
        <EtiquetaCampo htmlFor="origen-promos">Feria de origen</EtiquetaCampo>
        <select id="origen-promos" className={campo} value={origen} onChange={(e) => setOrigen(e.target.value)}>
          {origenes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre} ({rangoFechas(o.fechaInicio, o.fechaFin)})
            </option>
          ))}
        </select>
      </div>
      <p className="text-[0.8125rem] text-suave">Copia las promociones activas. Los productos se emparejan por código con el catálogo de esta feria; los días no se copian.</p>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando || !origen} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Copiar promociones
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
