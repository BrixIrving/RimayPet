import { describe, test, expect } from "@jest/globals";
import request from "supertest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import { WebSocket as ClienteWebSocket } from "ws";
import { crearAplicacion } from "../composicion.ts";
import { adjuntarWebSocket, crearServidor } from "../api.ts";
import { EmisorTokensJose } from "../modulos/identidad/infraestructura/emisor-tokens-jose.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const rsa = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const emisor = new EmisorTokensJose(rsa.privateKey, rsa.publicKey);
async function crearCuenta(app: ReturnType<typeof crearAplicacion>): Promise<string> {
  return crearCuentaPara(app, "ana@example.com");
}
async function crearCuentaPara(app: ReturnType<typeof crearAplicacion>, correo: string): Promise<string> {
  await app.identidad!.controlador.postRegistro({ correo, contrasena: "contraseña-segura-123" });
  await app.despachador.despacharPendientes();
  const login = await app.identidad!.controlador.postLogin({ correo, contrasena: "contraseña-segura-123" }, "192.0.2.10");
  return (login.cuerpo as { accessToken: string }).accessToken;
}

describe("API HTTP de RimayPet", () => {
  test("CA-B3-DEP-01: Vercel reescribe API y salud a Render conservando el origen del navegador", () => {
    const archivo = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../frontend/vercel.json");
    const vercel = JSON.parse(readFileSync(archivo, "utf8")) as { rewrites: Array<{ source: string; destination: string }> };
    expect(vercel.rewrites).toEqual([
      { source: "/api/v1/(.*)", destination: "https://rimaypet-api.onrender.com/api/v1/$1" },
      { source: "/health/(.*)", destination: "https://rimaypet-api.onrender.com/health/$1" },
    ]);
  });

  test("CA-INT-03: las respuestas identifican la réplica configurada y OpenAPI declara la cabecera", async () => {
    const replicaAnterior = process.env.REPLICA_ID;
    try {
      for (const replicaId of ["a", "b"]) {
        process.env.REPLICA_ID = replicaId;
        const servidor = crearServidor(crearAplicacion());
        const respuesta = await request(servidor).get("/health/live");
        expect(respuesta.status).toBe(200);
        expect(respuesta.headers["x-replica-id"]).toBe(replicaId);
      }
    } finally {
      if (replicaAnterior === undefined) delete process.env.REPLICA_ID;
      else process.env.REPLICA_ID = replicaAnterior;
    }
    const archivo = resolve(dirname(fileURLToPath(import.meta.url)), "../../openapi.yaml");
    const contrato = parse(readFileSync(archivo, "utf8")) as {
      components: { headers: Record<string, unknown> };
      paths: { "/health/live": { get: { responses: { "200": { headers: Record<string, unknown> } } } } };
    };
    expect(contrato.components.headers["X-Replica-Id"]).toBeDefined();
    expect(contrato.paths["/health/live"].get.responses["200"].headers["X-Replica-Id"]).toBeDefined();
  });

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

  test("CA-SOC-09: inicializa perfiles ausentes y conserva cambios ante el evento de registro tardío", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const correo = "ana-legada@example.com";
    const contrasena = "cuenta-legada-segura-123";
    const registro = await request(servidor).post("/api/v1/auth/register").send({ correo, contrasena });
    expect(registro.status).toBe(201);
    const login = await request(servidor).post("/api/v1/auth/login").send({ correo, contrasena });
    expect(login.status).toBe(200);
    const accessToken = (login.body as { accessToken: string }).accessToken;

    const inicial = await request(servidor).get("/api/v1/owners/me/profile").set("authorization", `Bearer ${accessToken}`);
    expect(inicial.status).toBe(200);
    expect(inicial.body).toMatchObject({ id: registro.body.id, nombre: "ana-legada", fotoUrl: null });

    const editado = await request(servidor).patch("/api/v1/owners/me/profile")
      .set("authorization", `Bearer ${accessToken}`).send({ nombre: "Ana Rimay", fotoUrl: null });
    expect(editado.status).toBe(200);
    expect(await app.despachador.despacharPendientes()).toBe(1);

    const posterior = await request(servidor).get("/api/v1/owners/me/profile").set("authorization", `Bearer ${accessToken}`);
    expect(posterior.status).toBe(200);
    expect(posterior.body).toMatchObject({ nombre: "Ana Rimay", fotoUrl: null });
  });

  test("CA-SOC-05 y CA-SOC-06: persiste conversaciones y entrega mensajes al participante por WebSocket", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const tokenAna = await crearCuentaPara(app, "mensajeria-ana@example.com");
    const tokenLuis = await crearCuentaPara(app, "mensajeria-luis@example.com");
    const tokenEva = await crearCuentaPara(app, "mensajeria-eva@example.com");
    const http = createServer(crearServidor(app));
    const canal = adjuntarWebSocket(http, app);
    await new Promise<void>((resolver, rechazar) => {
      http.once("error", rechazar);
      http.listen(0, resolver);
    });
    const direccion = http.address();
    if (!direccion || typeof direccion === "string") throw new Error("No se pudo obtener el puerto de prueba.");
    const servidor = `http://127.0.0.1:${direccion.port}`;
    let socketLuis: ClienteWebSocket | undefined;
    try {
      const noAutenticado = await request(servidor).get("/api/v1/conversations");
      expect(noAutenticado.status).toBe(401);
      const creada = await request(servidor).post("/api/v1/conversations")
        .set("authorization", `Bearer ${tokenAna}`).send({ idDestinatario: (await request(servidor).get("/api/v1/auth/me").set("authorization", `Bearer ${tokenLuis}`)).body.id });
      expect(creada.status).toBe(200);
      const idConversacion = (creada.body as { id: string }).id;
      const listaAna = await request(servidor).get("/api/v1/conversations").set("authorization", `Bearer ${tokenAna}`);
      expect(listaAna.body.conversaciones).toHaveLength(1);
      const noParticipante = await request(servidor).get(`/api/v1/conversations/${idConversacion}/messages`).set("authorization", `Bearer ${tokenEva}`);
      expect(noParticipante.status).toBe(403);

      socketLuis = new ClienteWebSocket(`ws://127.0.0.1:${direccion.port}/ws`);
      const autenticado = new Promise<void>((resolver, rechazar) => {
        socketLuis!.on("open", () => socketLuis!.send(JSON.stringify({ tipo: "autenticar", accessToken: tokenLuis })));
        socketLuis!.on("message", (datos) => {
          const evento = JSON.parse(datos.toString()) as { tipo?: string };
          if (evento.tipo === "autenticado") resolver();
        });
        socketLuis!.on("error", rechazar);
      });
      await autenticado;
      const entrega = new Promise<string>((resolver, rechazar) => {
        const timeout = setTimeout(() => rechazar(new Error("No llegó la notificación WebSocket.")), 3000);
        socketLuis!.on("message", (datos) => {
          const evento = JSON.parse(datos.toString()) as { tipo?: string; mensaje?: { contenido?: string } };
          if (evento.tipo === "mensaje_nuevo" && evento.mensaje?.contenido === "Hola desde RimayPet") {
            clearTimeout(timeout);
            resolver(evento.mensaje.contenido);
          }
        });
      });
      const enviado = await request(servidor).post(`/api/v1/conversations/${idConversacion}/messages`)
        .set("authorization", `Bearer ${tokenAna}`).send({ contenido: "Hola desde RimayPet" });
      expect(enviado.status).toBe(201);
      expect(await entrega).toBe("Hola desde RimayPet");
      const historial = await request(servidor).get(`/api/v1/conversations/${idConversacion}/messages`).set("authorization", `Bearer ${tokenLuis}`);
      expect(historial.body.mensajes[0].contenido).toBe("Hola desde RimayPet");
    } finally {
      socketLuis?.close();
      canal.close();
      await new Promise<void>((resolver) => http.close(() => resolver()));
    }
  });

  test("CA-ALE-06: Idempotency-Key repetida devuelve el mismo reporte sin duplicar el evento", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const accessToken = await crearCuentaPara(app, "idempotencia-alerta@example.com");
    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${accessToken}`).send({ nombre: "Canela", especie: "perro" });
    const cuerpo = { idMascota: mascota.body.id, latitud: -13.16, longitud: -74.22, radioKm: 3 };
    const primera = await request(servidor).post("/api/v1/alerts").set("authorization", `Bearer ${accessToken}`).set("Idempotency-Key", "alerta-prueba-1").send(cuerpo);
    const segunda = await request(servidor).post("/api/v1/alerts").set("authorization", `Bearer ${accessToken}`).set("Idempotency-Key", "alerta-prueba-1").send(cuerpo);
    expect(primera.status).toBe(201);
    expect(segunda.status).toBe(201);
    expect(segunda.body.id).toBe(primera.body.id);
    expect(app.bandeja.todos().filter((e) => e.evento.tipo === "MascotaPerdidaReportada")).toHaveLength(1);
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

  test("CA-PER-02: el dueño puede consultar y modificar su mascota, pero otro usuario recibe 404", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const tokenAna = await crearCuentaPara(app, "per02-ana@example.com");
    const tokenLuis = await crearCuentaPara(app, "per02-luis@example.com");
    const creada = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${tokenAna}`).send({ nombre: "Canela", especie: "perro" });
    const id = creada.body.id as string;
    expect((await request(servidor).get(`/api/v1/pets/${id}`).set("authorization", `Bearer ${tokenAna}`)).body.nombre).toBe("Canela");
    expect((await request(servidor).get(`/api/v1/pets/${id}`).set("authorization", `Bearer ${tokenLuis}`)).status).toBe(404);
    expect((await request(servidor).patch(`/api/v1/pets/${id}`).set("authorization", `Bearer ${tokenLuis}`).send({ nombre: "Robada" })).status).toBe(404);
    const actualizada = await request(servidor).patch(`/api/v1/pets/${id}`).set("authorization", `Bearer ${tokenAna}`).send({ nombre: "Canela II" });
    expect(actualizada.status).toBe(200);
    expect(actualizada.body).toMatchObject({ id, nombre: "Canela II", especie: "perro" });

    const sinSesion = await request(servidor).get("/api/v1/pets");
    expect(sinSesion.status).toBe(401);

    const listaAna = await request(servidor).get("/api/v1/pets").set("authorization", `Bearer ${tokenAna}`);
    expect(listaAna.status).toBe(200);
    expect(listaAna.body).toEqual({ mascotas: [{ id, nombre: "Canela II", especie: "perro" }] });

    const listaLuis = await request(servidor).get("/api/v1/pets").set("authorization", `Bearer ${tokenLuis}`);
    expect(listaLuis.status).toBe(200);
    expect(listaLuis.body).toEqual({ mascotas: [] });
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
      "/auth/me": ["get"],
      "/auth/me/email": ["put"],
      "/auth/me/password": ["put"],
      "/pets": ["get", "post"],
      "/pets/{id}": ["get", "patch"],
      "/owners/me/location": ["put"],
      "/owners/me/profile": ["get", "patch"],
      "/owners/discover/pets": ["get"],
      "/owners/me/push-subscription": ["put"],
      "/media/upload-url": ["post"],
      "/media/local/{id}": ["get", "put"],
      "/posts": ["post"],
      "/follows/{petId}": ["delete", "post"],
      "/follows": ["get"],
      "/feed": ["get"],
      "/conversations": ["get", "post"],
      "/conversations/{id}/messages": ["get", "post"],
      "/alerts": ["post"],
      "/alerts/{id}/status": ["get", "patch"],
      "/alerts/{id}/sightings": ["post"],
      "/health/live": ["get"],
      "/health/ready": ["get"],
      "/metrics": ["get"],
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

  test("CA-PUB-01: entrega URL de carga local firmada y limita tipo y tamaño", async () => {
    const directorio = await mkdtemp(join(tmpdir(), "rimaypet-pub-"));
    const directorioAnterior = process.env.LOCAL_MEDIA_DIR;
    process.env.LOCAL_MEDIA_DIR = directorio;
    try {
      const app = crearAplicacion({ emisorIdentidad: emisor });
      const token = await crearCuenta(app);
      const servidor = crearServidor(app);
      const rechazada = await request(servidor).post("/api/v1/media/upload-url").set("authorization", `Bearer ${token}`).send({ tipo: "application/pdf", tamanio: 10 });
      expect(rechazada.status).toBe(422);
      const demasiadoGrande = await request(servidor).post("/api/v1/media/upload-url").set("authorization", `Bearer ${token}`).send({ tipo: "image/jpeg", tamanio: 10 * 1024 * 1024 + 1 });
      expect(demasiadoGrande.status).toBe(422);
      const subida = await request(servidor).post("/api/v1/media/upload-url").set("authorization", `Bearer ${token}`).send({ tipo: "image/jpeg", tamanio: 4 });
      expect(subida.status).toBe(200);
      expect(subida.body.expiraEnSegundos).toBe(300);
      const url = new URL(subida.body.url as string);
      const carga = await request(servidor).put(`${url.pathname}${url.search}`).set("content-type", "image/jpeg").send(Buffer.from("abcd"));
      expect(carga.status).toBe(204);
      const medio = await request(servidor).get(new URL(subida.body.mediaUrl as string).pathname);
      expect(medio.status).toBe(200);
      expect(medio.body).toEqual(Buffer.from("abcd"));
    } finally {
      if (directorioAnterior === undefined) delete process.env.LOCAL_MEDIA_DIR;
      else process.env.LOCAL_MEDIA_DIR = directorioAnterior;
      await rm(directorio, { recursive: true, force: true });
    }
  });

  test("CA-PUB-02: solo el dueño publica en la mascota y la bandeja guarda PublicacionCreada", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const autor = await crearCuentaPara(app, "autor-pub@example.com");
    const intruso = await crearCuentaPara(app, "intruso-pub@example.com");
    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${autor}`).send({ nombre: "Luna", especie: "gato" });
    const cuerpo = { idMascota: mascota.body.id, texto: "Paseo por el parque", medios: [] };
    expect((await request(servidor).post("/api/v1/posts").set("authorization", `Bearer ${intruso}`).send(cuerpo)).status).toBe(403);
    const creada = await request(servidor).post("/api/v1/posts").set("authorization", `Bearer ${autor}`).send(cuerpo);
    expect(creada.status).toBe(201);
    expect(app.bandeja.pendientes(20).some((e) => e.evento.tipo === "PublicacionCreada")).toBe(true);
  });

  test("CA-PUB-03, CA-PUB-04 y CA-PUB-06: seguir, paginar sin duplicados e invalidar cache-aside local", async () => {
    const app = crearAplicacion({ emisorIdentidad: emisor });
    const servidor = crearServidor(app);
    const autor = await crearCuentaPara(app, "autor-feed@example.com");
    const lector = await crearCuentaPara(app, "lector-feed@example.com");
    const mascota = await request(servidor).post("/api/v1/pets").set("authorization", `Bearer ${autor}`).send({ nombre: "Michi", especie: "gato" });
    expect((await request(servidor).post(`/api/v1/follows/${mascota.body.id}`).set("authorization", `Bearer ${lector}`)).status).toBe(204);
    const primeraLectura = await request(servidor).get("/api/v1/feed").set("authorization", `Bearer ${lector}`);
    expect(primeraLectura.body.publicaciones).toEqual([]);
    for (const texto of ["uno", "dos", "tres"]) {
      expect((await request(servidor).post("/api/v1/posts").set("authorization", `Bearer ${autor}`).send({ idMascota: mascota.body.id, texto })).status).toBe(201);
    }
    const pagina1 = await request(servidor).get("/api/v1/feed?limit=2").set("authorization", `Bearer ${lector}`);
    const pagina2 = await request(servidor).get(`/api/v1/feed?limit=2&cursor=${encodeURIComponent(pagina1.body.siguienteCursor)}`).set("authorization", `Bearer ${lector}`);
    expect(pagina1.body.publicaciones).toHaveLength(2);
    expect(pagina2.body.publicaciones).toHaveLength(1);
    expect(pagina1.body.publicaciones[0].creadoEn >= pagina1.body.publicaciones[1].creadoEn).toBe(true);
    expect(new Set([...pagina1.body.publicaciones, ...pagina2.body.publicaciones].map((p) => p.id)).size).toBe(3);
    await request(servidor).get("/api/v1/feed?limit=2").set("authorization", `Bearer ${lector}`);
    const metricas = await request(servidor).get("/metrics");
    expect(metricas.text).toMatch(/rimaypet_feed_cache_hits_total 1/);
    expect(metricas.text).toMatch(/rimaypet_feed_cache_misses_total 3/);
    expect(metricas.text).toMatch(/rimaypet_feed_cache_invalidations_total 4/);
    expect(metricas.text).toMatch(/rimaypet_feed_db_queries_total 3/);
    expect(metricas.text).toMatch(/rimaypet_feed_db_query_duration_ms_total \d+/);
    expect((await request(servidor).delete(`/api/v1/follows/${mascota.body.id}`).set("authorization", `Bearer ${lector}`)).status).toBe(204);
    expect((await request(servidor).get("/api/v1/feed").set("authorization", `Bearer ${lector}`)).body.publicaciones).toEqual([]);
  });
});


