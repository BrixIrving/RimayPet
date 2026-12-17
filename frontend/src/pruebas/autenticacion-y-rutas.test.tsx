import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { RutasAplicacion } from "../App";
import { ProveedorSesion } from "../sesion/SesionContexto";

function renderApp(rutaInicial: string) {
  return render(
    <MemoryRouter initialEntries={[rutaInicial]}>
      <ProveedorSesion>
        <RutasAplicacion />
      </ProveedorSesion>
    </MemoryRouter>,
  );
}

describe("Autenticación y protección de rutas", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
    window.sessionStorage.clear();
  });

  it("CA-SOC-07: /inicio termina en la pantalla de acceso sin sesión y no cicla con /", async () => {
    renderApp("/inicio");
    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
  });

  it("CA-SOC-07 y CA-SOC-11: el menú de cuenta muestra identidad, edición y un indicador desplegable", async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem("rimaypet_refresh_token", "refresh-inicial-12345678901234567890");
    vi.mocked(globalThis.fetch).mockImplementation(async (entrada) => {
      const ruta = String(entrada);
      if (ruta === "/api/v1/auth/refresh") {
        return new Response(JSON.stringify({ accessToken: "jwt-1", refreshToken: "refresh-rotado-12345678901234567890" }), { status: 200 });
      }
      if (ruta === "/api/v1/auth/me") {
        return new Response(JSON.stringify({ id: "u-1", correo: "ana@example.com", rol: "usuario" }), { status: 200 });
      }
      if (ruta === "/api/v1/owners/me/profile") {
        return new Response(JSON.stringify({ id: "u-1", nombre: "Ana Pérez", fotoUrl: null, latitud: null, longitud: null, radioKm: 5 }), { status: 200 });
      }
      throw new Error(`Solicitud inesperada: ${ruta}`);
    });

    renderApp("/perfil");
    expect(await screen.findAllByText("ana@example.com")).not.toHaveLength(0);
    await user.click(screen.getByLabelText("Abrir menú de cuenta"));
    const indicador = screen.getByLabelText("Abrir menú de cuenta").querySelector(".flecha-menu");
    expect(indicador).toBeInTheDocument();
    expect(indicador).toBeEmptyDOMElement();
    expect(screen.getByRole("link", { name: "Editar perfil y cuenta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
  });

  it("CA-SOC-10: presenta el correo debajo del nombre en el resumen de perfil", async () => {
    window.sessionStorage.setItem("rimaypet_refresh_token", "refresh-inicial-12345678901234567890");
    vi.mocked(globalThis.fetch).mockImplementation(async (entrada) => {
      const ruta = String(entrada);
      if (ruta === "/api/v1/auth/refresh") {
        return new Response(JSON.stringify({ accessToken: "jwt-1", refreshToken: "refresh-rotado-12345678901234567890" }), { status: 200 });
      }
      if (ruta === "/api/v1/auth/me") {
        return new Response(JSON.stringify({ id: "u-1", correo: "ana@example.com", rol: "usuario" }), { status: 200 });
      }
      if (ruta === "/api/v1/owners/me/profile") {
        return new Response(JSON.stringify({ id: "u-1", nombre: "Ana Pérez", fotoUrl: null, latitud: null, longitud: null, radioKm: 5 }), { status: 200 });
      }
      throw new Error(`Solicitud inesperada: ${ruta}`);
    });

    renderApp("/perfil");
    const nombre = await screen.findByText("Ana Pérez", { selector: ".perfil-resumen-identidad strong" });
    expect(nombre.parentElement).toHaveClass("perfil-resumen-identidad");
    expect(nombre.nextElementSibling).toHaveClass("perfil-resumen-correo");
    expect(nombre.nextElementSibling).toHaveTextContent("ana@example.com");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("CA-FRO-03: redirige a /login al visitar una ruta protegida sin sesión", async () => {
    renderApp("/mascotas");
    expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
  });

  it("CA-FRO-02: /login guarda refreshToken en sessionStorage y muestra errores 401 y 429", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ title: "No autenticado", status: 401, detail: "Inválido" }), { status: 401 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ title: "Demasiadas solicitudes", status: 429, detail: "Límite" }), { status: 429 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: "jwt-en-memoria", refreshToken: "refresh-en-session-1234567890123456" }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ mascotas: [] }), { status: 200 }));

    renderApp("/login");

    await user.type(screen.getByLabelText(/Correo electrónico/i), "ana@ejemplo.com");
    await user.type(screen.getByLabelText(/Contraseña/i), "clave-incorrecta");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Correo o contraseña incorrectos.");

    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/espera unos minutos/i);

    await user.click(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByRole("heading", { name: "Mis mascotas" })).toBeInTheDocument();
    expect(window.sessionStorage.getItem("rimaypet_refresh_token")).toBe("refresh-en-session-1234567890123456");
    expect(window.localStorage.length).toBe(0);
  });

  it("CA-FRO-01: /registro muestra mensaje claro ante 409 y navega a /login tras 201", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ title: "Conflicto", status: 409, detail: "Duplicado" }), { status: 409 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "u-1", correo: "nueva@ejemplo.com", rol: "usuario" }), { status: 201 }),
      );

    renderApp("/registro");

    await user.type(screen.getByLabelText(/Correo electrónico/i), "nueva@ejemplo.com");
    await user.type(screen.getByLabelText(/Contraseña/i), "ClaveSegura123");
    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Ya existe una cuenta/i);

    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Iniciar sesión" })).toBeInTheDocument();
    });
  });
});
