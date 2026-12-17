import { afterAll, beforeAll, describe, test, expect } from "@jest/globals";
import { generateKeyPairSync } from "node:crypto";
import { importPKCS8, SignJWT } from "jose";
import { crearAplicacion } from "../composicion.ts";
import { EmisorTokensJose } from "../modulos/identidad/infraestructura/emisor-tokens-jose.ts";
import { CorreoElectronico } from "../modulos/identidad/dominio/correo-electronico.ts";
import { Contrasena } from "../modulos/identidad/dominio/contrasena.ts";

let privada = "";
let publica = "";
let emisor: EmisorTokensJose;
beforeAll(() => {
  const claves = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
  privada = claves.privateKey; publica = claves.publicKey; emisor = new EmisorTokensJose(privada, publica);
});

function sistema() { return crearAplicacion({ emisorIdentidad: emisor }); }
async function registrar(app: ReturnType<typeof sistema>, correo = "ana@example.com") {
  return app.identidad!.controlador.postRegistro({ correo, contrasena: "contraseña-segura-123" });
}
async function iniciar(app: ReturnType<typeof sistema>, correo = "ana@example.com", contrasena = "contraseña-segura-123") {
  return app.identidad!.controlador.postLogin({ correo, contrasena }, "192.0.2.10");
}

describe("Identidad y autenticación", () => {
  test("CA-IDE-01: registra una cuenta y nunca devuelve el hash", async () => {
    const app = sistema();
    const r = await registrar(app);
    expect(r.estado).toBe(201);
    expect(r.cuerpo).toMatchObject({ correo: "ana@example.com", rol: "usuario" });
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/hash|contrasena/i);
  });

  test("CA-IDE-02: un correo normalizado ya registrado responde 409", async () => {
    const app = sistema();
    await registrar(app);
    const r = await registrar(app, "ANA@EXAMPLE.COM");
    expect(r.estado).toBe(409);
  });

  test("CA-IDE-03: login devuelve JWT RS256 de 15 minutos y refresh opaco de siete días", async () => {
    const app = sistema(); await registrar(app);
    const r = await iniciar(app);
    expect(r.estado).toBe(200);
    const tokens = r.cuerpo as { accessToken: string; refreshToken: string };
    expect(tokens.accessToken.split(".")).toHaveLength(3);
    expect(tokens.refreshToken).not.toContain(".");
    const identidad = await emisor.verificar(tokens.accessToken);
    expect(identidad.rol).toBe("usuario");
    const payload = JSON.parse(Buffer.from(tokens.accessToken.split(".")[1]!, "base64url").toString("utf8")) as { exp: number; iat: number };
    expect(payload.exp - payload.iat).toBe(900);
    const renovado = await app.identidad!.controlador.postRefresh({ refreshToken: tokens.refreshToken });
    expect(renovado.estado).toBe(200);
  });

  test("CA-IDE-04: correo inexistente y contraseña incorrecta responden igual", async () => {
    const app = sistema(); await registrar(app);
    const incorrecta = await iniciar(app, "ana@example.com", "otra-contraseña-123");
    const inexistente = await iniciar(app, "nadie@example.com", "otra-contraseña-123");
    expect(incorrecta.estado).toBe(401);
    expect(inexistente.estado).toBe(401);
    expect((incorrecta.cuerpo as { detail: string }).detail).toBe((inexistente.cuerpo as { detail: string }).detail);
  });

  test("CA-IDE-05: rota refresh, rechaza reutilización y revoca su familia", async () => {
    const app = sistema(); await registrar(app);
    const primero = (await iniciar(app)).cuerpo as { refreshToken: string };
    const segundo = (await app.identidad!.controlador.postRefresh(primero)).cuerpo as { refreshToken: string };
    expect((await app.identidad!.controlador.postRefresh(primero)).estado).toBe(401);
    expect((await app.identidad!.controlador.postRefresh(segundo)).estado).toBe(401);
  });

  test("CA-IDE-06: logout revoca el token de renovación", async () => {
    const app = sistema(); await registrar(app);
    const login = await iniciar(app);
    expect(login.estado).toBe(200);
    const tokens = login.cuerpo as { refreshToken: string };
    expect(tokens.refreshToken).toHaveLength(64);
    const cierre = await app.identidad!.controlador.postLogout({ refreshToken: tokens.refreshToken });
    expect(cierre).toMatchObject({ estado: 204 });
    expect((await app.identidad!.controlador.postRefresh({ refreshToken: tokens.refreshToken })).estado).toBe(401);
  });

  test("CA-IDE-10: consulta y actualiza el correo solo tras validar la contraseña actual", async () => {
    const app = sistema();
    const registrado = await registrar(app);
    const id = (registrado.cuerpo as { id: string }).id;
    expect(await app.identidad!.controlador.getActual(id)).toMatchObject({
      estado: 200,
      cuerpo: { id, correo: "ana@example.com", rol: "usuario" },
    });
    expect(await app.identidad!.controlador.putCorreo(id, { contrasenaActual: "incorrecta", correoNuevo: "nueva@example.com" })).toMatchObject({ estado: 401 });
    expect(await app.identidad!.controlador.putCorreo(id, { contrasenaActual: "contraseña-segura-123", correoNuevo: "nueva@example.com" })).toMatchObject({
      estado: 200,
      cuerpo: { id, correo: "nueva@example.com" },
    });
    expect((await iniciar(app, "nueva@example.com")).estado).toBe(200);
    expect((await registrar(app, "otra@example.com")).estado).toBe(201);
    const otroId = (await app.identidad!.controlador.getActual(id)).cuerpo as { id: string };
    expect(otroId.id).toBe(id);
    const duplicado = await app.identidad!.controlador.putCorreo(id, { contrasenaActual: "contraseña-segura-123", correoNuevo: "otra@example.com" });
    expect(duplicado.estado).toBe(409);
  });

  test("CA-IDE-11: cambiar contraseña revoca refresh tokens y exige volver a iniciar sesión", async () => {
    const app = sistema();
    await registrar(app);
    const tokens = (await iniciar(app)).cuerpo as { accessToken: string; refreshToken: string };
    const identidad = await app.identidad!.autenticar(`Bearer ${tokens.accessToken}`);
    expect(identidad).not.toBeNull();
    const respuesta = await app.identidad!.controlador.putContrasena(identidad!.usuarioId, {
      contrasenaActual: "contraseña-segura-123",
      contrasenaNueva: "OtraClaveSegura-2026",
    });
    expect(respuesta.estado).toBe(204);
    expect((await app.identidad!.controlador.postRefresh(tokens)).estado).toBe(401);
    expect((await iniciar(app)).estado).toBe(401);
    expect((await iniciar(app, "ana@example.com", "OtraClaveSegura-2026")).estado).toBe(200);
  });

  test("CA-IDE-07: el sexto intento por correo e IP responde 429", async () => {
    const app = sistema();
    const respuestas = [];
    for (let i = 0; i < 6; i++) respuestas.push(await iniciar(app, "nadie@example.com", "incorrecta"));
    expect(respuestas.slice(0, 5).every((r) => r.estado === 401)).toBe(true);
    expect(respuestas[5]!.estado).toBe(429);
  });

  test("CA-IDE-08: filtro rechaza token ausente, vencido y firmado con otra clave", async () => {
    const app = sistema();
    expect(await app.identidad!.autenticar(undefined)).toBeNull();
    const llavePrivada = await importPKCS8(privada, "RS256");
    const vencido = await new SignJWT({ rol: "usuario" }).setProtectedHeader({ alg: "RS256" }).setSubject("u1").setIssuer("rimaypet").setAudience("rimaypet-api").setIssuedAt().setExpirationTime("-1s").sign(llavePrivada);
    expect(await app.identidad!.autenticar(`Bearer ${vencido}`)).toBeNull();
    const otraPareja = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const emisorIncorrecto = new EmisorTokensJose(otraPareja.privateKey, publica);
    const usuario = { id: "u1", rol: "usuario" as const, correo: new CorreoElectronico("u@example.com"), hashContrasena: "hash", creadoEn: new Date().toISOString() };
    const firmadoMal = await emisorIncorrecto.emitir(usuario);
    expect(await app.identidad!.autenticar(`Bearer ${firmadoMal}`)).toBeNull();
  });

  test("CA-IDE-09: registro y UsuarioRegistrado entran juntos en la bandeja", async () => {
    const app = sistema();
    const r = await registrar(app, "luz@example.com");
    const idUsuario = (r.cuerpo as { id: string }).id;
    const evento = app.bandeja.todos().find((e) => e.evento.tipo === "UsuarioRegistrado");
    expect(evento?.evento.datos.idUsuario).toBe(idUsuario);
    await app.despachador.despacharPendientes();
    expect((await app.perfiles.controlador.postMascota(idUsuario, { nombre: "Luna", especie: "gato" })).estado).toBe(201);
    await app.perfiles.consumirUsuarioRegistrado(evento!.evento);
  });

  test("CA-IDE-01: correo y contraseña aplican reglas del dominio", () => {
    expect(() => new CorreoElectronico("invalido")).toThrow();
    expect(() => new Contrasena("corta")).toThrow();
  });
});
