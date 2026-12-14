import { ErrorApi } from "./tipos";
import type {
  Alerta,
  EstadoAlerta,
  EstadoPublicoAlerta,
  EstadoSalud,
  Mascota,
  ProblemaHttp,
  Tokens,
  Usuario,
} from "./tipos";

export interface AlmacenTokens {
  obtenerAccessToken(): string | null;
  obtenerRefreshToken(): string | null;
  guardarTokens(tokens: Tokens): void;
  limpiarTokens(): void;
}

async function parsearError(res: Response): Promise<ErrorApi> {
  try {
    const data = (await res.json()) as Partial<ProblemaHttp>;
    return new ErrorApi(
      res.status,
      data.title ?? "Error en la solicitud",
      data.detail ?? `La solicitud respondió con estado ${res.status}.`,
    );
  } catch {
    return new ErrorApi(res.status, "Error en la solicitud", `La solicitud respondió con estado ${res.status}.`);
  }
}

export class ClienteApi {
  readonly #almacen: AlmacenTokens;
  #renovacionEnCurso: Promise<Tokens | null> | null = null;

  constructor(almacen: AlmacenTokens) {
    this.#almacen = almacen;
  }

  async #renovarTokens(): Promise<Tokens | null> {
    if (this.#renovacionEnCurso) return this.#renovacionEnCurso;

    const refreshToken = this.#almacen.obtenerRefreshToken();
    if (!refreshToken) {
      this.#almacen.limpiarTokens();
      return null;
    }

    this.#renovacionEnCurso = (async () => {
      try {
        const res = await fetch("/api/v1/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          this.#almacen.limpiarTokens();
          return null;
        }
        const nuevos = (await res.json()) as Tokens;
        this.#almacen.guardarTokens(nuevos);
        return nuevos;
      } catch {
        this.#almacen.limpiarTokens();
        return null;
      } finally {
        this.#renovacionEnCurso = null;
      }
    })();

    return this.#renovacionEnCurso;
  }

  async solicitar<T>(
    ruta: string,
    opciones: RequestInit = {},
    config: { autenticada?: boolean; reintentarEn401?: boolean } = {},
  ): Promise<T> {
    const { autenticada = true, reintentarEn401 = true } = config;
    const headers = new Headers(opciones.headers);
    if (opciones.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (autenticada) {
      let token = this.#almacen.obtenerAccessToken();
      if (!token && this.#almacen.obtenerRefreshToken()) {
        const renovado = await this.#renovarTokens();
        token = renovado?.accessToken ?? null;
      }
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    const res = await fetch(ruta, { ...opciones, headers });

    if (res.status === 401 && autenticada && reintentarEn401) {
      const renovado = await this.#renovarTokens();
      if (renovado) {
        return this.solicitar<T>(ruta, opciones, { autenticada, reintentarEn401: false });
      }
    }

    if (!res.ok) {
      throw await parsearError(res);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  registrar(correo: string, contrasena: string): Promise<Usuario> {
    return this.solicitar<Usuario>(
      "/api/v1/auth/register",
      { method: "POST", body: JSON.stringify({ correo, contrasena }) },
      { autenticada: false },
    );
  }

  async iniciarSesion(correo: string, contrasena: string): Promise<Tokens> {
    const tokens = await this.solicitar<Tokens>(
      "/api/v1/auth/login",
      { method: "POST", body: JSON.stringify({ correo, contrasena }) },
      { autenticada: false },
    );
    this.#almacen.guardarTokens(tokens);
    return tokens;
  }

  async cerrarSesion(): Promise<void> {
    const refreshToken = this.#almacen.obtenerRefreshToken();
    try {
      if (refreshToken) {
        await this.solicitar<void>(
          "/api/v1/auth/logout",
          { method: "POST", body: JSON.stringify({ refreshToken }) },
          { autenticada: false },
        );
      }
    } finally {
      this.#almacen.limpiarTokens();
    }
  }

  async listarMascotas(): Promise<Mascota[]> {
    const res = await this.solicitar<{ mascotas: Mascota[] }>("/api/v1/pets", { method: "GET" });
    return res.mascotas;
  }

  async crearMascota(nombre: string, especie: string): Promise<{ id: string }> {
    return this.solicitar<{ id: string }>("/api/v1/pets", {
      method: "POST",
      body: JSON.stringify({ nombre, especie }),
    });
  }

  obtenerMascota(id: string): Promise<Mascota> {
    return this.solicitar<Mascota>(`/api/v1/pets/${encodeURIComponent(id)}`);
  }

  actualizarUbicacion(latitud: number, longitud: number, radioKm: number): Promise<{ estado: string }> {
    return this.solicitar<{ estado: string }>("/api/v1/owners/me/location", {
      method: "PUT",
      body: JSON.stringify({ latitud, longitud, radioKm }),
    });
  }

  reportarAlerta(
    datos: { idMascota: string; descripcion?: string; latitud: number; longitud: number; radioKm?: number },
    claveIdempotencia: string,
  ): Promise<Alerta> {
    return this.solicitar<Alerta>("/api/v1/alerts", {
      method: "POST",
      headers: { "Idempotency-Key": claveIdempotencia },
      body: JSON.stringify(datos),
    });
  }

  consultarEstadoAlerta(id: string): Promise<EstadoPublicoAlerta> {
    return this.solicitar<EstadoPublicoAlerta>(
      `/api/v1/alerts/${encodeURIComponent(id)}/status`,
      { method: "GET" },
      { autenticada: false },
    );
  }

  actualizarEstadoAlerta(id: string, estado: Exclude<EstadoAlerta, "perdida">): Promise<Alerta> {
    return this.solicitar<Alerta>(`/api/v1/alerts/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ estado }),
    });
  }

  async consultarSalud(): Promise<EstadoSalud> {
    const res = await fetch("/health/ready");
    if (!res.ok) {
      throw await parsearError(res);
    }
    const body = (await res.json()) as { estado: string };
    return {
      estado: body.estado,
      replicaId: res.headers.get("X-Replica-Id"),
    };
  }
}
