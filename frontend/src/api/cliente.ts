import { ErrorApi } from "./tipos";
import type {
  Alerta,
  CuentaActual,
  Conversacion,
  EstadoAlerta,
  EstadoPublicoAlerta,
  EstadoSalud,
  Mascota,
  MascotaPublica,
  Mensaje,
  PaginaMensajes,
  PaginaFeed,
  PerfilPropietario,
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

  async obtenerTokenAcceso(forzarRenovacion = false): Promise<string> {
    let token = this.#almacen.obtenerAccessToken();
    if ((forzarRenovacion || !token) && this.#almacen.obtenerRefreshToken()) {
      token = (await this.#renovarTokens())?.accessToken ?? null;
    }
    if (!token) throw new ErrorApi(401, "No autenticado", "Inicia sesión para continuar.");
    return token;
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

  obtenerCuentaActual(): Promise<CuentaActual> {
    return this.solicitar<CuentaActual>("/api/v1/auth/me");
  }

  obtenerPerfilPropietario(): Promise<PerfilPropietario> {
    return this.solicitar<PerfilPropietario>("/api/v1/owners/me/profile");
  }

  actualizarPerfilPropietario(datos: { nombre: string; fotoUrl: string | null }): Promise<Pick<PerfilPropietario, "id" | "nombre" | "fotoUrl">> {
    return this.solicitar("/api/v1/owners/me/profile", { method: "PATCH", body: JSON.stringify(datos) });
  }

  actualizarCorreo(correoNuevo: string, contrasenaActual: string): Promise<{ id: string; correo: string }> {
    return this.solicitar("/api/v1/auth/me/email", {
      method: "PUT",
      body: JSON.stringify({ correoNuevo, contrasenaActual }),
    });
  }

  actualizarContrasena(contrasenaActual: string, contrasenaNueva: string): Promise<void> {
    return this.solicitar<void>("/api/v1/auth/me/password", {
      method: "PUT",
      body: JSON.stringify({ contrasenaActual, contrasenaNueva }),
    }).then(() => this.#almacen.limpiarTokens());
  }

  obtenerUrlSubida(tipo: string, tamanio: number): Promise<{ url: string; mediaUrl: string; headers?: Record<string, string>; expiraEnSegundos: number }> {
    return this.solicitar("/api/v1/media/upload-url", {
      method: "POST",
      body: JSON.stringify({ tipo, tamanio }),
    });
  }

  async subirImagen(archivo: File): Promise<string> {
    const subida = await this.obtenerUrlSubida(archivo.type, archivo.size);
    const headers = new Headers();
    headers.set("Content-Type", subida.headers?.["content-type"] ?? archivo.type);
    let respuesta: Response;
    try {
      respuesta = await fetch(subida.url, { method: "PUT", headers, body: archivo });
    } catch {
      throw new Error("No se pudo cargar la imagen. Verifica la conexión y la configuración CORS del almacenamiento.");
    }
    if (!respuesta.ok) throw new Error(`La carga de la imagen respondió HTTP ${respuesta.status}.`);
    return subida.mediaUrl;
  }

  obtenerMascotasDescubrimiento(): Promise<{ mascotas: MascotaPublica[] }> {
    return this.solicitar("/api/v1/owners/discover/pets");
  }

  obtenerSeguimientos(): Promise<{ idMascotas: string[] }> {
    return this.solicitar("/api/v1/follows");
  }

  obtenerFeed(cursor?: string): Promise<PaginaFeed> {
    const parametros = new URLSearchParams({ limit: "20" });
    if (cursor) parametros.set("cursor", cursor);
    return this.solicitar(`/api/v1/feed?${parametros.toString()}`);
  }

  seguirMascota(idMascota: string): Promise<void> {
    return this.solicitar(`/api/v1/follows/${encodeURIComponent(idMascota)}`, { method: "POST" });
  }

  dejarDeSeguirMascota(idMascota: string): Promise<void> {
    return this.solicitar(`/api/v1/follows/${encodeURIComponent(idMascota)}`, { method: "DELETE" });
  }

  crearConversacion(idDestinatario: string): Promise<{ id: string }> {
    return this.solicitar("/api/v1/conversations", {
      method: "POST",
      body: JSON.stringify({ idDestinatario }),
    });
  }

  async obtenerConversaciones(): Promise<Conversacion[]> {
    const resultado = await this.solicitar<{ conversaciones: Conversacion[] }>("/api/v1/conversations");
    return resultado.conversaciones;
  }

  obtenerMensajes(idConversacion: string, cursor?: string): Promise<PaginaMensajes> {
    const parametros = new URLSearchParams({ limit: "50" });
    if (cursor) parametros.set("cursor", cursor);
    return this.solicitar(`/api/v1/conversations/${encodeURIComponent(idConversacion)}/messages?${parametros.toString()}`);
  }

  enviarMensaje(idConversacion: string, contenido: string): Promise<Mensaje> {
    return this.solicitar(`/api/v1/conversations/${encodeURIComponent(idConversacion)}/messages`, {
      method: "POST",
      body: JSON.stringify({ contenido }),
    });
  }

  crearPublicacion(datos: { idMascota: string; texto: string; medios: string[] }): Promise<{ id: string }> {
    return this.solicitar("/api/v1/posts", { method: "POST", body: JSON.stringify(datos) });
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
