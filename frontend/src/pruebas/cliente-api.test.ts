import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ClienteApi } from "../api/cliente";
import type { AlmacenTokens } from "../api/cliente";
import type { Tokens } from "../api/tipos";

describe("ClienteApi", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function crearAlmacen(inicial?: Partial<Tokens>): AlmacenTokens {
    let access = inicial?.accessToken ?? null;
    let refresh = inicial?.refreshToken ?? null;
    return {
      obtenerAccessToken: () => access,
      obtenerRefreshToken: () => refresh,
      guardarTokens: (t) => {
        access = t.accessToken;
        refresh = t.refreshToken;
      },
      limpiarTokens: () => {
        access = null;
        refresh = null;
      },
    };
  }

  it("CA-FRO-03: renueva el token una vez ante 401 y reintenta la solicitud", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ title: "No autenticado", status: 401, detail: "Expirado" }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: "nuevo-access", refreshToken: "nuevo-refresh-12345678901234567890" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "p-1", nombre: "Canela", especie: "perro" }), { status: 200 }));

    const almacen = crearAlmacen({
      accessToken: "viejo-access",
      refreshToken: "viejo-refresh-12345678901234567890",
    });
    const cliente = new ClienteApi(almacen);

    const mascota = await cliente.obtenerMascota("p-1");

    expect(mascota.nombre).toBe("Canela");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/auth/refresh");
    expect(almacen.obtenerAccessToken()).toBe("nuevo-access");
    expect(almacen.obtenerRefreshToken()).toBe("nuevo-refresh-12345678901234567890");
  });

  it("CA-SOC-06: renueva el token de acceso al reconectar una sesión WebSocket expirada", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: "access-renovado", refreshToken: "refresh-renovado-12345678901234567890" }), { status: 200 }),
    );
    const cliente = new ClienteApi(crearAlmacen({
      accessToken: "access-expirado",
      refreshToken: "refresh-valido-12345678901234567890",
    }));

    await expect(cliente.obtenerTokenAcceso(true)).resolves.toBe("access-renovado");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/auth/refresh");
  });

  it("CA-FRO-03: no reintenta más de una vez si la renovación falla y limpia la sesión", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 401, detail: "Expirado" }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 401, detail: "Refresh inválido" }), { status: 401 }));

    const almacen = crearAlmacen({
      accessToken: "viejo-access",
      refreshToken: "viejo-refresh-12345678901234567890",
    });
    const cliente = new ClienteApi(almacen);

    await expect(cliente.obtenerMascota("p-1")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(almacen.obtenerAccessToken()).toBeNull();
    expect(almacen.obtenerRefreshToken()).toBeNull();
  });

  it("CA-FRO-09: usa rutas relativas /api/v1 sin dirección del servidor", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "a-1", nombreMascota: "Canela", estado: "perdida" }), { status: 200 }),
    );

    const cliente = new ClienteApi(crearAlmacen());
    await cliente.consultarEstadoAlerta("a-1");

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/alerts/a-1/status");
  });
});
