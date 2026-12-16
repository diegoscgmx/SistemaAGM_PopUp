"use client";
import { useCallback, useEffect, useReducer, useRef } from "react";
import type { LineaCarrito, MetodoPago, PagoBorrador } from "./calculo";

// Varios carritos abiertos a la vez (un cliente por pestaña). Se guardan en la
// tablet para que una recarga accidental no borre una venta a medias.

export interface Carrito {
  /** uuid: también es la clave de idempotencia de registrar_venta */
  id: string;
  numero: number;
  lineas: LineaCarrito[];
  pagos: PagoBorrador[];
}

interface Estado {
  carritos: Carrito[];
  activoId: string;
  siguienteNumero: number;
}

type Accion =
  | { tipo: "restaurar"; estado: Estado }
  | { tipo: "nuevo" }
  | { tipo: "activar"; id: string }
  | { tipo: "cerrar"; id: string }
  | { tipo: "agregar"; productoId: string }
  | { tipo: "cantidad"; productoId: string; cantidad: number }
  | { tipo: "vaciar" }
  | { tipo: "dejarPendiente"; id: string; lineas: LineaCarrito[] }
  | { tipo: "pagoNuevo"; metodo: MetodoPago; montoCentavos: number }
  | { tipo: "pagoCambiar"; id: string; cambios: Partial<PagoBorrador> }
  | { tipo: "pagoQuitar"; id: string }
  | { tipo: "pagosLimpiar" };

const uuid = () => crypto.randomUUID();
const nuevoCarrito = (numero: number): Carrito => ({ id: uuid(), numero, lineas: [], pagos: [] });

function inicial(): Estado {
  const c = nuevoCarrito(1);
  return { carritos: [c], activoId: c.id, siguienteNumero: 2 };
}

// Antes de montar no se generan ids (el servidor prerenderiza la página):
// se usa un carrito provisional que el primer efecto reemplaza.
const PROVISIONAL: Estado = {
  carritos: [{ id: "provisional", numero: 1, lineas: [], pagos: [] }],
  activoId: "provisional",
  siguienteNumero: 2,
};

function enActivo(estado: Estado, fn: (c: Carrito) => Carrito): Estado {
  return { ...estado, carritos: estado.carritos.map((c) => (c.id === estado.activoId ? fn(c) : c)) };
}

function reductor(estado: Estado, a: Accion): Estado {
  switch (a.tipo) {
    case "restaurar":
      return a.estado;
    case "nuevo": {
      const c = nuevoCarrito(estado.siguienteNumero);
      return { carritos: [...estado.carritos, c], activoId: c.id, siguienteNumero: estado.siguienteNumero + 1 };
    }
    case "activar":
      return { ...estado, activoId: a.id };
    case "cerrar": {
      const resto = estado.carritos.filter((c) => c.id !== a.id);
      if (resto.length === 0) {
        // Siempre queda un carrito; la numeración vuelve a empezar.
        const c = nuevoCarrito(1);
        return { carritos: [c], activoId: c.id, siguienteNumero: 2 };
      }
      const idx = estado.carritos.findIndex((c) => c.id === a.id);
      const activoId = estado.activoId === a.id ? resto[Math.max(0, idx - 1)].id : estado.activoId;
      return { ...estado, carritos: resto, activoId };
    }
    case "agregar":
      return enActivo(estado, (c) => {
        const existe = c.lineas.find((l) => l.productoId === a.productoId);
        const lineas = existe
          ? c.lineas.map((l) =>
              l.productoId === a.productoId ? { ...l, cantidad: Math.min(999, l.cantidad + 1) } : l,
            )
          : [...c.lineas, { productoId: a.productoId, cantidad: 1 }];
        // Si cambia el carrito, los montos de pago ya no sirven.
        return { ...c, lineas, pagos: [] };
      });
    case "cantidad":
      return enActivo(estado, (c) => ({
        ...c,
        lineas:
          a.cantidad <= 0
            ? c.lineas.filter((l) => l.productoId !== a.productoId)
            : c.lineas.map((l) =>
                l.productoId === a.productoId ? { ...l, cantidad: Math.min(999, a.cantidad) } : l,
              ),
        pagos: [],
      }));
    case "vaciar":
      return enActivo(estado, (c) => ({ ...c, lineas: [], pagos: [] }));
    case "dejarPendiente": {
      // Ya se cobró una parte: el resto es otra venta, con clave de idempotencia nueva.
      const nuevoId = uuid();
      return {
        ...estado,
        activoId: estado.activoId === a.id ? nuevoId : estado.activoId,
        carritos: estado.carritos.map((c) =>
          c.id === a.id ? { ...c, id: nuevoId, lineas: a.lineas, pagos: [] } : c,
        ),
      };
    }
    case "pagoNuevo":
      return enActivo(estado, (c) => ({
        ...c,
        pagos: [...c.pagos, { id: uuid(), metodo: a.metodo, montoCentavos: a.montoCentavos }],
      }));
    case "pagoCambiar":
      return enActivo(estado, (c) => ({
        ...c,
        pagos: c.pagos.map((p) => (p.id === a.id ? { ...p, ...a.cambios } : p)),
      }));
    case "pagoQuitar":
      return enActivo(estado, (c) => ({ ...c, pagos: c.pagos.filter((p) => p.id !== a.id) }));
    case "pagosLimpiar":
      return enActivo(estado, (c) => ({ ...c, pagos: [] }));
  }
}

// Lo guardado en la tablet puede venir incompleto o dañado; aceptarlo así
// rompería la pantalla en cada recarga.
function esEstadoValido(x: unknown): x is Estado {
  const e = x as Estado;
  return Boolean(
    e &&
      Array.isArray(e.carritos) &&
      e.carritos.length > 0 &&
      e.carritos.every(
        (c) => c && typeof c.id === "string" && Array.isArray(c.lineas) && Array.isArray(c.pagos),
      ) &&
      typeof e.activoId === "string" &&
      typeof e.siguienteNumero === "number",
  );
}

/** Carritos de un usuario para un día de caja concreto. */
export function useCarritos(claveAlmacen: string) {
  const [estado, despachar] = useReducer(reductor, PROVISIONAL);
  const restaurado = useRef(false);

  useEffect(() => {
    let restaurar = inicial();
    try {
      const guardado = localStorage.getItem(claveAlmacen);
      if (guardado) {
        const e = JSON.parse(guardado);
        if (esEstadoValido(e)) restaurar = e;
      }
    } catch {
      // Datos corruptos: se empieza de cero.
    }
    despachar({ tipo: "restaurar", estado: restaurar });
    restaurado.current = true;
  }, [claveAlmacen]);

  useEffect(() => {
    if (!restaurado.current || estado.activoId === "provisional") return;
    try {
      localStorage.setItem(claveAlmacen, JSON.stringify(estado));
    } catch {
      // Almacenamiento lleno o bloqueado: se vende igual, sin respaldo ante recargas.
    }
  }, [claveAlmacen, estado]);

  const activo = estado.carritos.find((c) => c.id === estado.activoId) ?? estado.carritos[0];
  const d = useCallback((a: Accion) => despachar(a), []);
  return { carritos: estado.carritos, activo, despachar: d };
}
