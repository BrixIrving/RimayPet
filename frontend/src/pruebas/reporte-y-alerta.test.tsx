import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { RutasAplicacion } from "../App";
import { ProveedorSesion } from "../sesion/SesionContexto";

function renderConSesion(rutaInicial: string) {
  window.sessionStorage.setItem("rimaypet_refresh_token", "refresh-valido-1234567890123456789012");
  return render(
    <MemoryRouter initialEntries={[rutaInicial]}>
      <ProveedorSesion>
        <RutasAplicacion />
      </ProveedorSesion>
    </MemoryRouter>,
  );
}

describe("Formulario de reporte y estado público", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("CA-FRO-04: /mascotas carga y lista las mascotas desde GET /api/v1/pets", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: "jwt-1", refreshToken: "refresh-rotado-12345678901234567890" }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ mascotas: [{ id: "m-1", nombre: "Canela", especie: "perro" }] }), { status: 200 }),
      );

    renderConSesion("/mascotas");
    expect(await screen.findByText("Canela")).toBeInTheDocument();
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/pets");
  });

  it("CA-FRO-05: valida el formulario de reporte cuando falta mascota o el radio está fuera de rango", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: "jwt-1", refreshToken: "refresh-rotado-12345678901234567890" }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ mascotas: [] }), { status: 200 }));

    renderConSesion("/reportar");

    await user.click(await screen.findByRole("button", { name: "Publicar alerta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Selecciona o ingresa el ID/i);

    await user.type(screen.getByLabelText(/ID de la mascota/i), "11111111-1111-4111-8111-111111111111");
    const radioInput = screen.getByLabelText(/Radio de búsqueda/i);
    await user.clear(radioInput);
    await user.type(radioInput, "30");
    await user.click(screen.getByRole("button", { name: "Publicar alerta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/entre 0,5 y 20 km/i);
  });

  it("CA-FRO-05: envía POST /alerts con Idempotency-Key y muestra enlace público", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockImplementation(async (entrada) => {
      const ruta = String(entrada);
      if (ruta === "/api/v1/auth/refresh") {
        return new Response(JSON.stringify({ accessToken: "jwt-1", refreshToken: "refresh-rotado-12345678901234567890" }), { status: 200 });
      }
      if (ruta === "/api/v1/auth/me") {
        return new Response(JSON.stringify({ id: "u-1", correo: "ana@example.com", rol: "usuario" }), { status: 200 });
      }
      if (ruta === "/api/v1/owners/me/profile") {
        return new Response(JSON.stringify({ id: "u-1", nombre: "Ana", fotoUrl: null, latitud: null, longitud: null, radioKm: 5 }), { status: 200 });
      }
      if (ruta === "/api/v1/pets") return new Response(JSON.stringify({ mascotas: [] }), { status: 200 });
      if (ruta === "/api/v1/alerts") return new Response(JSON.stringify({ id: "alerta-123", estado: "perdida" }), { status: 201 });
      throw new Error(`Solicitud inesperada: ${ruta}`);
    });

    renderConSesion("/reportar");

    await user.type(await screen.findByLabelText(/ID de la mascota/i), "11111111-1111-4111-8111-111111111111");
    await user.click(screen.getByRole("button", { name: "Publicar alerta" }));

    expect(await screen.findByRole("status")).toHaveTextContent("/alerta/alerta-123");
    const alertaCall = fetchMock.mock.calls.find(([url]) => url === "/api/v1/alerts");
    expect((alertaCall?.[1]?.headers as Headers).get("Idempotency-Key")).toBeTruthy();
  });

  it("CA-FRO-06: /alerta/:id es público y muestra el nombre y estado de la mascota", async () => {
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "alerta-9", nombreMascota: "Canela", estado: "perdida" }), { status: 200 }),
    );

    render(
      <MemoryRouter initialEntries={["/alerta/alerta-9"]}>
        <ProveedorSesion>
          <RutasAplicacion />
        </ProveedorSesion>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: /Alerta: Canela/i })).toBeInTheDocument();
    expect(screen.getByText("perdida")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compartir enlace" })).toBeInTheDocument();
  });
});
