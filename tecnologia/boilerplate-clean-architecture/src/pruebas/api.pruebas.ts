import { describe, test, expect } from "@jest/globals";
import request from "supertest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { generateKeyPairSync } from "node:crypto";
import { crearAplicacion } from "../composicion.ts";
import { crearServidor } from "../api.ts";
import { EmisorTokensJose } from "../modulos/identidad/infraestructura/emisor-tokens-jose.ts";

const rsa = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const emisor = new EmisorTokensJose(rsa.privateKey, rsa.publicKey);
async function crearCuenta(app: ReturnType<typeof crearAplicacion>): Promise<string> {
  await app.identidad!.controlador.postRegistro({ correo: "ana@example.com", contrasena: "contraseña-segura-123" });
  await app.despachador.despacharPendientes();
  const login = await app.identidad!.controlador.postLogin({ correo: "ana@example.com", contrasena: "contraseña-segura-123" }, "192.0.2.10");
  return (login.cuerpo as { accessToken: string }).accessToken;
}

describe("API HTTP de RimayPet", () => {
  test("EQ: las rutas de salud responden 200", async () => {
    const servidor = crearServidor(crearAplicacion());
    const live = await request(servidor).get("/health/live");
    const ready = await request(servidor).get("/health/ready");
    expect(live.status).toBe(200);
    expect(ready.status).toBe(200);
  });

  test("CA-ALE-01: una mascota del usuario puede reportarse por HTTP", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const accessToken = await crearCuenta(app);
    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${accessToken}`).send({ nombre: "Canela", especie: "perro" });
    const cuerpo = { idMascota: (mascota.body as { id: string }).id, latitud: -13.16, longitud: -74.22, radioKm: 3 };

    const sinIdentidad = await request(servidor).post("/api/v1/alerts").send(cuerpo);
    expect(sinIdentidad.status).toBe(401);

    const ok = await request(servidor).post("/api/v1/alerts").set("authorization", `Bearer ${accessToken}`).send(cuerpo);
    expect(ok.status).toBe(201);

    const estado = await request(servidor).get(`/api/v1/alerts/${(ok.body as { id: string }).id}/status`);
    expect(estado.status).toBe(200);
  });

  test("CA-PER-01 y CA-PER-03: la API registra mascotas y ubicación del dueño", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const accessToken = await crearCuenta(app);
    const servidor = crearServidor(app);
    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${accessToken}`).send({ nombre: "Canela", especie: "perro" });
    expect(mascota.status).toBe(201);
    const ubicacion = await request(servidor).put("/api/v1/owners/me/location").set("authorization", `Bearer ${accessToken}`).send({ latitud: -13.1588, longitud: -74.2232, radioKm: 3 });
    expect(ubicacion.status).toBe(200);
    const invalida = await request(servidor).put("/api/v1/owners/me/location").set("authorization", `Bearer ${accessToken}`).send({ latitud: -13, longitud: -74, radioKm: 25 });
    expect(invalida.status).toBe(422);
  });

  test("CA-IDE-01, CA-IDE-03, CA-IDE-05 y CA-IDE-06: rutas HTTP de registro, login, refresh y logout", async () => {
    const servidor = crearServidor(crearAplicacion({ emisorIdentidad: emisor }));
    const credenciales = { correo: "ruta@example.com", contrasena: "contraseña-segura-123" };
    expect((await request(servidor).post("/api/v1/auth/register").send({ correo: "ruta@example.com", contrasena: "corta" })).status).toBe(422);
    const registro = await request(servidor).post("/api/v1/auth/register").send(credenciales);
    expect(registro.status).toBe(201);
    expect(JSON.stringify(registro.body)).not.toMatch(/hash|contrasena/i);
    expect((await request(servidor).post("/api/v1/auth/register").send(credenciales)).status).toBe(409);
    const login = await request(servidor).post("/api/v1/auth/login").send(credenciales);
    expect(login.status).toBe(200);
    const refresh0 = (login.body as { refreshToken: string }).refreshToken;
    const refresh = await request(servidor).post("/api/v1/auth/refresh").send({ refreshToken: refresh0 });
    expect(refresh.status).toBe(200);
    const refresh1 = (refresh.body as { refreshToken: string }).refreshToken;
    expect((await request(servidor).post("/api/v1/auth/refresh").send({ refreshToken: refresh0 })).status).toBe(401);
    expect((await request(servidor).post("/api/v1/auth/refresh").send({ refreshToken: refresh1 })).status).toBe(401);
    const login2 = await request(servidor).post("/api/v1/auth/login").send(credenciales);
    const refreshLogout = (login2.body as { refreshToken: string }).refreshToken;
    expect((await request(servidor).post("/api/v1/auth/logout").send({ refreshToken: refreshLogout })).status).toBe(204);
    expect((await request(servidor).post("/api/v1/auth/refresh").send({ refreshToken: refreshLogout })).status).toBe(401);
  });

  test("P3-API-01: cada método HTTP implementado aparece una sola vez en OpenAPI", () => {
    const archivo = resolve(dirname(fileURLToPath(import.meta.url)), "../../openapi.yaml");
    const contrato = parse(readFileSync(archivo, "utf8")) as { paths: Record<string, Record<string, unknown>> };
    const metodosHttp = new Set(["get", "post", "put", "patch", "delete"]);
    const actual = Object.fromEntries(Object.entries(contrato.paths).map(([ruta, operaciones]) => [
      ruta,
      Object.keys(operaciones).filter((metodo) => metodosHttp.has(metodo)).sort(),
    ]));
    expect(actual).toEqual({
      "/auth/register": ["post"],
      "/auth/login": ["post"],
      "/auth/refresh": ["post"],
      "/auth/logout": ["post"],
      "/pets": ["post"],
      "/owners/me/location": ["put"],
      "/owners/me/push-subscription": ["put"],
      "/alerts": ["post"],
      "/alerts/{id}/status": ["get", "patch"],
      "/alerts/{id}/sightings": ["post"],
      "/health/live": ["get"],
      "/health/ready": ["get"],
      "/docs": ["get"],
      "/docs/": ["get"],
    });
  });

  test("P3-API-02: contrato HTTP cubre Swagger, salud, autorización y flujo de alerta", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const docsRedirect = await request(servidor).get("/docs");
    expect(docsRedirect.status).toBe(301);
    expect(docsRedirect.headers.location).toBe("/docs/");
    const docs = await request(servidor).get("/docs/");
    expect(docs.status).toBe(200);
    expect(docs.text).toMatch(/swagger-ui/i);
    expect((await request(servidor).get("/health/ready")).status).toBe(200);

    const accessToken = await crearCuenta(app);
    const protegidaSinToken = await request(servidor).post("/api/v1/pets").send({ nombre: "Michi", especie: "gato" });
    expect(protegidaSinToken.status).toBe(401);
    expect(protegidaSinToken.headers["content-type"]).toMatch(/application\/problem\+json/);
    expect(protegidaSinToken.body).toMatchObject({ type: "about:blank", title: "No autenticado", status: 401, detail: expect.any(String) });

    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${accessToken}`).send({ nombre: "Michi", especie: "gato" });
    expect(mascota.status).toBe(201);
    const reporte = await request(servidor).post("/api/v1/alerts").set("authorization", `Bearer ${accessToken}`).send({ idMascota: mascota.body.id, latitud: -13.16, longitud: -74.22, radioKm: 3 });
    expect(reporte.status).toBe(201);
    const id = (reporte.body as { id: string }).id;
    expect((await request(servidor).get(`/api/v1/alerts/${id}/status`)).status).toBe(200);
    expect((await request(servidor).patch(`/api/v1/alerts/${id}/status`).set("authorization", `Bearer ${accessToken}`).send({ estado: "avistada" })).status).toBe(200);
    expect((await request(servidor).post(`/api/v1/alerts/${id}/sightings`).set("authorization", `Bearer ${accessToken}`).send({ latitud: -13.15, longitud: -74.21 })).status).toBe(201);
    const desconocida = await request(servidor).get("/ruta-inexistente");
    expect(desconocida.status).toBe(404);
    expect(desconocida.body).toMatchObject({ type: "about:blank", status: 404, detail: expect.any(String) });
  });

  test("P3-API-03: JSON malformado responde un problema RFC 9457", async () => {
    const respuesta = await request(crearServidor(crearAplicacion()))
      .post("/api/v1/auth/register")
      .set("content-type", "application/json")
      .send("{");
    expect(respuesta.status).toBe(400);
    expect(respuesta.headers["content-type"]).toMatch(/application\/problem\+json/);
    expect(respuesta.body).toMatchObject({ type: "about:blank", status: 400, title: "Solicitud no válida", detail: expect.any(String) });
  });

  test("CA-NOT-01: el usuario autenticado guarda su suscripción Web Push", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const accessToken = await crearCuenta(app);
    const suscripcion = { endpoint: "https://push.example.test/subscription/123", keys: { p256dh: "clave-publica", auth: "secreto" } };
    expect((await request(servidor).put("/api/v1/owners/me/push-subscription").send(suscripcion)).status).toBe(401);
    const respuesta = await request(servidor).put("/api/v1/owners/me/push-subscription").set("authorization", `Bearer ${accessToken}`).send(suscripcion);
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ estado: "actualizado" });
    const invalida = await request(servidor).put("/api/v1/owners/me/push-subscription").set("authorization", `Bearer ${accessToken}`).send({ endpoint: "no-url", keys: {} });
    expect(invalida.status).toBe(422);
  });
});


