"use client";
import { Copy, Download, FileSpreadsheet, LoaderCircle, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { botonBorde, botonPeligroTexto, botonPrimario, botonTexto, campo, campoFila } from "@/components/admin/clases";
import { CampoMonto } from "@/components/admin/CampoMonto";
import { Aviso, Vacio } from "@/components/admin/ui";
import { EtiquetaCampo } from "@/components/campos";
import type { ProductoFeria } from "@/lib/admin/datos";
import { plural, rangoFechas } from "@/lib/admin/formato";
import { aCentavos, aTextoEditable, formatoCordobas } from "@/lib/dinero";
import type { FilaCatalogo } from "@/lib/admin/excelCatalogo";
import { normalizar } from "@/lib/venta/textos";
import {
  agregarProducto,
  cambiarActivoProducto,
  copiarCatalogo,
  editarProducto,
  importarCatalogo,
  quitarProducto,
} from "../../../acciones/catalogo";

type Origen = { id: string; nombre: string; fechaInicio: string; fechaFin: string };
type Panel = null | "agregar" | "importar" | "copiar";

export function EditorCatalogo({ feriaId, productos, origenes }: { feriaId: string; productos: ProductoFeria[]; origenes: Origen[] }) {
  const [panel, setPanel] = useState<Panel>(null);
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const ocultos = productos.filter((p) => !p.activo).length;

  const q = normalizar(busqueda);
  const visibles = q ? productos.filter((p) => normalizar(p.codigo).includes(q) || normalizar(p.nombre).includes(q)) : productos;
  const alternar = (p: Panel) => setPanel((actual) => (actual === p ? null : p));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={botonPrimario} aria-expanded={panel === "agregar"} onClick={() => alternar("agregar")}>
          <Plus className="size-5" aria-hidden />
          Agregar producto
        </button>
        <button type="button" className={botonBorde} aria-expanded={panel === "importar"} onClick={() => alternar("importar")}>
          <FileSpreadsheet className="size-[18px]" aria-hidden />
          Importar Excel
        </button>
        {origenes.length > 0 && (
          <button type="button" className={botonBorde} aria-expanded={panel === "copiar"} onClick={() => alternar("copiar")}>
            <Copy className="size-[18px]" aria-hidden />
            Copiar de otra feria
          </button>
        )}
      </div>

      {panel === "agregar" && <AgregarProducto feriaId={feriaId} onListo={() => setPanel(null)} />}
      {panel === "importar" && <ImportarExcel feriaId={feriaId} productos={productos} onListo={() => setPanel(null)} />}
      {panel === "copiar" && <CopiarDe feriaId={feriaId} origenes={origenes} onListo={() => setPanel(null)} />}

      {productos.length === 0 ? (
        <div className="mt-6">
          <Vacio titulo="El catálogo está vacío">
            Agrega los productos uno por uno, impórtalos desde un archivo de Excel con la plantilla, o copia el catálogo de otra feria. Solo lo que
            esté aquí aparece en la caja.
          </Vacio>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-0 flex-1 basis-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-suave" aria-hidden />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por código o nombre"
                aria-label="Buscar en el catálogo"
                className={`${campoFila} bg-panel pl-10 focus:bg-white`}
              />
            </div>
            <p className="numeros text-[0.875rem] text-suave">
              {productos.length} {productos.length === 1 ? "producto" : "productos"}
              {ocultos ? ` · ${ocultos} ${ocultos === 1 ? "oculto" : "ocultos"} en caja` : ""}
            </p>
          </div>
          {visibles.length === 0 ? (
            <p className="mt-4 rounded-xl bg-panel px-4 py-6 text-center text-[0.9375rem] text-suave">Ningún producto coincide.</p>
          ) : (
            <ul className="mt-3 divide-y divide-linea rounded-2xl border border-linea">
              {visibles.map((p) =>
                editando === p.id ? (
                  <EditarFila key={p.id} producto={p} onListo={() => setEditando(null)} />
                ) : (
                  <Fila key={p.id} producto={p} onEditar={() => setEditando(p.id)} />
                ),
              )}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Fila({ producto: p, onEditar }: { producto: ProductoFeria; onEditar: () => void }) {
  const [enviando, iniciar] = useTransition();
  const [quitar, setQuitar] = useState(false);

  const alternarActivo = () =>
    iniciar(async () => {
      const r = await cambiarActivoProducto(p.id, !p.activo);
      if (!r.ok) toast.error(r.mensaje);
    });

  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${p.activo ? "" : "bg-panel/60"}`}>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-[0.8125rem] font-semibold tracking-[0.04em] text-marca-700">{p.codigo}</p>
        <p className={`truncate text-[0.9375rem] font-medium ${p.activo ? "text-texto" : "text-suave"}`}>{p.nombre}</p>
      </div>
      <p className="numeros w-28 shrink-0 text-right text-[1.0625rem] font-semibold text-texto">
        {p.precio === 0 ? <span className="rounded-full bg-marca-50 px-2.5 py-1 text-[0.8125rem] text-marca-800">Regalía</span> : formatoCordobas(p.precio)}
      </p>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        <button
          type="button"
          role="switch"
          aria-checked={p.activo}
          aria-label={`${p.nombre}: ${p.activo ? "a la venta" : "oculto en caja"}`}
          disabled={enviando}
          onClick={alternarActivo}
          className="presionable inline-flex h-12 items-center gap-2 rounded-xl px-2.5 text-[0.875rem] font-medium text-suave hover:bg-marca-50"
        >
          <span className={`relative h-6 w-10 rounded-full transition-colors duration-150 ${p.activo ? "bg-marca-700" : "bg-linea"}`} aria-hidden>
            <span
              className={`absolute top-0.5 left-0 size-5 rounded-full bg-white transition-transform duration-200 ease-[var(--ease-salida)] ${
                p.activo ? "translate-x-[18px]" : "translate-x-0.5"
              }`}
            />
          </span>
          <span className="w-[4.5rem] text-left">{p.activo ? "A la venta" : "Oculto"}</span>
        </button>
        <button type="button" className={`${botonTexto} px-2.5`} onClick={onEditar} aria-label={`Editar ${p.nombre}`}>
          <Pencil className="size-[18px]" aria-hidden />
        </button>
        {/* Ya vendido: no se puede quitar. El hueco mantiene alineados los precios. */}
        {p.vendido && (
          <span className={`${botonPeligroTexto} invisible px-2.5`} aria-hidden>
            <Trash2 className="size-[18px]" />
          </span>
        )}
        {!p.vendido &&
          (quitar ? (
            <button
              type="button"
              disabled={enviando}
              className="presionable inline-flex h-12 items-center rounded-xl bg-error px-3 text-[0.875rem] font-semibold text-white"
              onClick={() =>
                iniciar(async () => {
                  const r = await quitarProducto(p.id);
                  if (!r.ok) {
                    toast.error(r.mensaje);
                    setQuitar(false);
                  }
                })
              }
              onBlur={() => setQuitar(false)}
            >
              ¿Quitar?
            </button>
          ) : (
            <button type="button" className={`${botonPeligroTexto} px-2.5`} onClick={() => setQuitar(true)} aria-label={`Quitar ${p.nombre} del catálogo`}>
              <Trash2 className="size-[18px]" aria-hidden />
            </button>
          ))}
      </div>
    </li>
  );
}

function EditarFila({ producto: p, onListo }: { producto: ProductoFeria; onListo: () => void }) {
  const [nombre, setNombre] = useState(p.nombre);
  const [precio, setPrecio] = useState(aTextoEditable(p.precio));
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const centavos = aCentavos(precio);

  const guardar = () => {
    if (centavos === null) return setError("Escribe el precio. Para una regalía, escribe 0.");
    iniciar(async () => {
      const r = await editarProducto(p.id, { nombre, precio: centavos });
      if (!r.ok) return setError(r.mensaje);
      toast.success(`${p.codigo} guardado.`);
      onListo();
    });
  };

  return (
    <li className="bg-marca-50/60 px-4 py-4">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <p className="text-[0.8125rem] font-semibold tracking-[0.04em] text-marca-700">{p.codigo}</p>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="space-y-1.5">
            <EtiquetaCampo htmlFor={`nombre-${p.id}`}>Nombre</EtiquetaCampo>
            <input id={`nombre-${p.id}`} className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={160} autoFocus />
          </div>
          <div className="space-y-1.5">
            <EtiquetaCampo htmlFor={`precio-${p.id}`}>Precio</EtiquetaCampo>
            <CampoMonto id={`precio-${p.id}`} value={precio} onChange={(e) => setPrecio(e.target.value)} aria-invalid={centavos === null} />
          </div>
        </div>
        <p className="text-[0.8125rem] text-suave">El nombre cambia en todas las ferias que usan este código; el precio, solo en esta. Las ventas ya hechas no cambian.</p>
        <Aviso>{error}</Aviso>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={enviando} className={botonPrimario}>
            {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
            Guardar
          </button>
          <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
            Cancelar
          </button>
        </div>
      </form>
    </li>
  );
}

function AgregarProducto({ feriaId, onListo }: { feriaId: string; onListo: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [precio, setPrecio] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const centavos = aCentavos(precio);

  const agregar = (otro: boolean) => {
    if (!codigo.trim() || !nombre.trim()) return setError("Escribe el código y el nombre.");
    if (centavos === null) return setError("Escribe el precio. Para una regalía, escribe 0.");
    setError(null);
    iniciar(async () => {
      const r = await agregarProducto(feriaId, { codigo, nombre, precio: centavos });
      if (!r.ok) return setError(r.mensaje);
      toast.success(`${codigo.trim().toUpperCase()} agregado.`);
      if (!otro) return onListo();
      setCodigo("");
      setNombre("");
      setPrecio("");
      document.getElementById("nuevo-codigo")?.focus();
    });
  };

  return (
    <form
      className="mt-4 space-y-4 rounded-2xl border border-linea bg-panel p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        agregar(true);
      }}
    >
      <div className="grid gap-3 md:grid-cols-[160px_minmax(0,1fr)_180px]">
        <div className="space-y-1.5">
          <EtiquetaCampo htmlFor="nuevo-codigo">Código</EtiquetaCampo>
          <input
            id="nuevo-codigo"
            className={`${campo} uppercase`}
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            maxLength={40}
            autoFocus
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="01-0078"
          />
        </div>
        <div className="space-y-1.5">
          <EtiquetaCampo htmlFor="nuevo-nombre">Nombre</EtiquetaCampo>
          <input id="nuevo-nombre" className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={160} placeholder="Pulsera permanente oro 18k" />
        </div>
        <div className="space-y-1.5">
          <EtiquetaCampo htmlFor="nuevo-precio">Precio</EtiquetaCampo>
          <CampoMonto id="nuevo-precio" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="950" />
        </div>
      </div>
      <p className="text-[0.8125rem] text-suave">
        Si el código ya existe en otra feria, se usa el mismo producto con este nombre. Para una regalía, pon precio 0: se registra en la caja sin
        cobrar.
      </p>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Agregar y seguir
        </button>
        <button type="button" disabled={enviando} className={botonBorde} onClick={() => agregar(false)}>
          Agregar y cerrar
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Importar Excel: se descarga la plantilla, se llena y se sube el archivo.
// Antes de guardar se ve lo que entra y qué filas tienen errores.
// ---------------------------------------------------------------------------
function ImportarExcel({ feriaId, productos, onListo }: { feriaId: string; productos: ProductoFeria[]; onListo: () => void }) {
  const [archivo, setArchivo] = useState<string | null>(null);
  const [filas, setFilas] = useState<FilaCatalogo[] | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);

  const lista = filas ?? [];
  const conError = lista.filter((f) => f.error);
  const yaEstan = new Map(productos.map((p) => [p.codigo, p]));
  const validas = lista.filter((f) => !f.error);
  const nuevos = validas.filter((f) => !yaEstan.has(f.codigo)).length;
  const cambian = validas.length - nuevos;

  const bajarPlantilla = async () => {
    setBajando(true);
    try {
      const { descargarPlantilla } = await import("@/lib/admin/plantillaCatalogo");
      await descargarPlantilla();
    } catch {
      toast.error("No se pudo crear la plantilla. Intenta otra vez.");
    } finally {
      setBajando(false);
    }
  };

  const leer = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    setArchivo(f.name);
    setFilas(null);
    if (!/\.xlsx$/i.test(f.name)) {
      setError("El archivo debe ser de Excel (.xlsx). Si es .xls o .csv, ábrelo en Excel y guárdalo como .xlsx.");
      return;
    }
    setLeyendo(true);
    try {
      const { leerArchivoCatalogo } = await import("@/lib/admin/plantillaCatalogo");
      const leidas = await leerArchivoCatalogo(f);
      setFilas(leidas);
      if (leidas.length === 0) setError("El archivo no tiene productos. Llena la hoja «Catálogo» desde la fila 2.");
    } catch {
      setError("No se pudo leer el archivo. Revisa que sea la plantilla guardada como Excel (.xlsx).");
    } finally {
      setLeyendo(false);
      if (entrada.current) entrada.current.value = ""; // permite volver a elegir el mismo archivo ya corregido
    }
  };

  const importar = () => {
    setError(null);
    iniciar(async () => {
      const r = await importarCatalogo(
        feriaId,
        lista.map((f) => ({ codigo: f.codigo, nombre: f.nombre, precio: f.precio ?? 0 })),
      );
      if (!r.ok) return setError(r.mensaje);
      const { agregados, actualizados } = r.datos;
      toast.success(
        [agregados && `${agregados} agregados`, actualizados && `${actualizados} actualizados`].filter(Boolean).join(" · ") || "Catálogo al día.",
      );
      onListo();
    });
  };

  return (
    <div className="mt-4 space-y-5 rounded-2xl border border-linea bg-panel p-4 md:p-5">
      <ol className="grid gap-3 md:grid-cols-2">
        <li className="flex flex-col gap-3 rounded-xl border border-linea bg-white p-4">
          <div>
            <p className="text-[0.9375rem] font-semibold text-texto">1. Descarga la plantilla</p>
            <p className="mt-1 text-[0.8125rem] leading-snug text-suave">Trae las columnas Código, Nombre y Precio, y una hoja con instrucciones y un ejemplo.</p>
          </div>
          <button type="button" className={`${botonBorde} mt-auto self-start`} onClick={bajarPlantilla} disabled={bajando}>
            {bajando ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <Download className="size-[18px]" aria-hidden />}
            Descargar plantilla
          </button>
        </li>
        <li className="flex flex-col gap-3 rounded-xl border border-linea bg-white p-4">
          <div>
            <p className="text-[0.9375rem] font-semibold text-texto">2. Sube el archivo lleno</p>
            <p className="mt-1 text-[0.8125rem] leading-snug text-suave">
              {archivo ? (
                <>
                  Archivo: <span className="font-medium break-all text-texto">{archivo}</span>
                </>
              ) : (
                "Antes de guardar vas a ver lo que entra. Los códigos que ya estén en esta feria se actualizan."
              )}
            </p>
          </div>
          <input
            ref={entrada}
            id="archivo-catalogo"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => leer(e.target.files?.[0])}
          />
          <label htmlFor="archivo-catalogo" className={`${botonBorde} mt-auto cursor-pointer self-start ${leyendo ? "pointer-events-none opacity-60" : ""}`}>
            {leyendo ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : <Upload className="size-[18px]" aria-hidden />}
            {archivo ? "Elegir otro archivo" : "Elegir archivo"}
          </label>
        </li>
      </ol>

      {lista.length > 0 && (
        <div className="max-h-80 overflow-auto rounded-xl border border-linea bg-white">
          <table className="w-full text-left text-[0.875rem]">
            <thead className="sticky top-0 bg-white text-[0.8125rem] text-suave">
              <tr className="border-b border-linea">
                <th scope="col" className="w-14 px-3 py-2 text-right font-medium">Fila</th>
                <th scope="col" className="px-3 py-2 font-medium">Código</th>
                <th scope="col" className="px-3 py-2 font-medium">Nombre</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Precio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linea">
              {lista.map((f) => (
                <tr key={f.linea} className={f.error ? "bg-error-fondo" : ""}>
                  <td className="numeros px-3 py-2 text-right align-top text-suave">{f.linea}</td>
                  <td className="px-3 py-2 align-top font-semibold whitespace-nowrap text-marca-700">{f.codigo || "—"}</td>
                  <td className="px-3 py-2 align-top">
                    {f.nombre || "—"}
                    {f.error ? (
                      <span className="block text-[0.8125rem] font-semibold text-error">{f.error}</span>
                    ) : (
                      yaEstan.has(f.codigo) && <span className="block text-[0.8125rem] text-suave">Ya está: se actualiza</span>
                    )}
                  </td>
                  <td className="numeros px-3 py-2 text-right align-top whitespace-nowrap">
                    {f.precio === null ? "—" : f.precio === 0 ? "Regalía" : formatoCordobas(f.precio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Aviso>
        {error ??
          (conError.length
            ? `${conError.length === 1 ? "1 fila tiene" : `${conError.length} filas tienen`} errores (en rojo). Corrígelas en Excel y vuelve a subir el archivo.`
            : null)}
      </Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={enviando || lista.length === 0 || conError.length > 0} className={botonPrimario} onClick={importar}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          {lista.length === 0
            ? "Importar"
            : nuevos && cambian
              ? `Agregar ${nuevos} y actualizar ${cambian}`
              : nuevos
                ? `Agregar ${plural(nuevos, "producto", "productos")}`
                : `Actualizar ${plural(cambian, "producto", "productos")}`}
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function CopiarDe({ feriaId, origenes, onListo }: { feriaId: string; origenes: Origen[]; onListo: () => void }) {
  const [origen, setOrigen] = useState(origenes[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  return (
    <form
      className="mt-4 space-y-4 rounded-2xl border border-linea bg-panel p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await copiarCatalogo(feriaId, origen);
          if (!r.ok) return setError(r.mensaje);
          toast.success(r.datos ? `${r.datos} productos copiados.` : "No había productos nuevos que copiar.");
          onListo();
        });
      }}
    >
      <div className="max-w-lg space-y-1.5">
        <EtiquetaCampo htmlFor="origen-catalogo">Feria de origen</EtiquetaCampo>
        <select id="origen-catalogo" className={campo} value={origen} onChange={(e) => setOrigen(e.target.value)}>
          {origenes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nombre} ({rangoFechas(o.fechaInicio, o.fechaFin)})
            </option>
          ))}
        </select>
      </div>
      <p className="text-[0.8125rem] text-suave">Copia los productos a la venta con sus precios. Lo que ya esté en esta feria no se toca.</p>
      <Aviso>{error}</Aviso>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={enviando || !origen} className={botonPrimario}>
          {enviando ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Copiar catálogo
        </button>
        <button type="button" className={`${botonTexto} text-suave`} onClick={onListo}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
