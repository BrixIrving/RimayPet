import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ClienteApi } from "../api/cliente";
import type { AlmacenTokens } from "../api/cliente";
import type { Mascota, Tokens } from "../api/tipos";

const CLAVE_REFRESH = "rimaypet_refresh_token";
const CLAVE_MASCOTAS = "rimaypet_mascotas_sesion";

function leerRefreshStorage(): string | null {
  try {
    return window.sessionStorage.getItem(CLAVE_REFRESH);
  } catch {
    return null;
  }
}

function leerMascotasStorage(): Mascota[] {
  try {
    const raw = window.sessionStorage.getItem(CLAVE_MASCOTAS);
    return raw ? (JSON.parse(raw) as Mascota[]) : [];
  } catch {
    return [];
  }
}

export interface ValorSesion {
  autenticado: boolean;
  cliente: ClienteApi;
  mascotas: Mascota[];
  cargarMascotas: () => Promise<void>;
  agregarMascotaLocal: (mascota: Mascota) => void;
  iniciarSesion: (correo: string, contrasena: string) => Promise<void>;
  cerrarSesion: () => Promise<void>;
}

const ContextoSesion = createContext<ValorSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const accessTokenRef = useRef<string | null>(null);
  const [autenticado, setAutenticado] = useState<boolean>(() => Boolean(leerRefreshStorage()));
  const [mascotas, setMascotas] = useState<Mascota[]>(() => leerMascotasStorage());

  const almacen = useMemo<AlmacenTokens>(
    () => ({
      obtenerAccessToken: () => accessTokenRef.current,
      obtenerRefreshToken: () => leerRefreshStorage(),
      guardarTokens: (tokens: Tokens) => {
        accessTokenRef.current = tokens.accessToken;
        try {
          window.sessionStorage.setItem(CLAVE_REFRESH, tokens.refreshToken);
        } catch {
          // Ignorar si sessionStorage no está disponible.
        }
        setAutenticado(true);
      },
      limpiarTokens: () => {
        accessTokenRef.current = null;
        try {
          window.sessionStorage.removeItem(CLAVE_REFRESH);
          window.sessionStorage.removeItem(CLAVE_MASCOTAS);
        } catch {
          // Ignorar si sessionStorage no está disponible.
        }
        setMascotas([]);
        setAutenticado(false);
      },
    }),
    [],
  );

  const cliente = useMemo(() => new ClienteApi(almacen), [almacen]);

  const cargarMascotas = useCallback(async () => {
    const lista = await cliente.listarMascotas();
    setMascotas(lista);
    try {
      window.sessionStorage.setItem(CLAVE_MASCOTAS, JSON.stringify(lista));
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
  }, [cliente]);

  const agregarMascotaLocal = useCallback((mascota: Mascota) => {
    setMascotas((prev) => {
      const sinDuplicado = prev.filter((m) => m.id !== mascota.id);
      const siguiente = [mascota, ...sinDuplicado];
      try {
        window.sessionStorage.setItem(CLAVE_MASCOTAS, JSON.stringify(siguiente));
      } catch {
        // Ignorar si sessionStorage no está disponible.
      }
      return siguiente;
    });
  }, []);

  const iniciarSesion = useCallback(
    async (correo: string, contrasena: string) => {
      await cliente.iniciarSesion(correo, contrasena);
    },
    [cliente],
  );

  const cerrarSesion = useCallback(async () => {
    await cliente.cerrarSesion();
  }, [cliente]);

  const valor = useMemo<ValorSesion>(
    () => ({
      autenticado,
      cliente,
      mascotas,
      cargarMascotas,
      agregarMascotaLocal,
      iniciarSesion,
      cerrarSesion,
    }),
    [autenticado, cliente, mascotas, cargarMascotas, agregarMascotaLocal, iniciarSesion, cerrarSesion],
  );

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

export function usarSesion(): ValorSesion {
  const ctx = useContext(ContextoSesion);
  if (!ctx) throw new Error("usarSesion debe usarse dentro de ProveedorSesion.");
  return ctx;
}
