import { createServer } from "node:http";
import type { Server } from "node:http";
import { pathToFileURL } from "node:url";
import { crearAplicacion, crearAplicacionPg } from "./composicion.ts";
import type { Aplicacion } from "./composicion.ts";
import { EmisorTokensJose } from "./modulos/identidad/infraestructura/emisor-tokens-jose.ts";

async function leerJson(req: import("node:http").IncomingMessage): Promise<any> {
  const partes: Buffer[] = [];
  for await (const p of req) partes.push(p as Buffer);
  const texto = Buffer.concat(partes).toString("utf8");
  return texto ? JSON.parse(texto) : {};
}
/** Servidor HTTP mínimo; toda ruta privada extrae identidad del filtro JWT del módulo Identidad. */
export function crearServidor(app: Awaited<ReturnType<typeof crearAplicacionPg>> | Aplicacion): Server {
  const c = app.alertas.controlador;
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const enviar = (estado: number, cuerpo?: unknown) => {
      res.writeHead(estado, { "content-type": estado >= 400 ? "application/problem+json" : "application/json" });
      if (estado === 204 || cuerpo === undefined) return res.end();
      res.end(JSON.stringify(cuerpo));
    };
    try {
      if (req.method === "GET" && (url.pathname === "/health/live" || url.pathname === "/health/ready")) return enviar(200, { estado: "ok" });
      const controladorIdentidad = app.identidad?.controlador;
      if (req.method === "POST" && url.pathname === "/api/v1/auth/register") {
        if (!controladorIdentidad) return enviar(503, { type: "about:blank", title: "Servicio no disponible", status: 503, detail: "Identidad requiere claves JWT y persistencia configuradas." });
        const r = await controladorIdentidad.postRegistro(await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      if (req.method === "POST" && url.pathname === "/api/v1/auth/login") {
        if (!controladorIdentidad) return enviar(503, { type: "about:blank", title: "Servicio no disponible", status: 503, detail: "Identidad requiere claves JWT y persistencia configuradas." });
        const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "").split(",")[0]!.trim();
        const r = await controladorIdentidad.postLogin(await leerJson(req), ip); return enviar(r.estado, r.cuerpo);
      }
      if (req.method === "POST" && url.pathname === "/api/v1/auth/refresh") {
        if (!controladorIdentidad) return enviar(503, { type: "about:blank", title: "Servicio no disponible", status: 503, detail: "Identidad requiere claves JWT y persistencia configuradas." });
        const r = await controladorIdentidad.postRefresh(await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      if (req.method === "POST" && url.pathname === "/api/v1/auth/logout") {
        if (!controladorIdentidad) return enviar(503, { type: "about:blank", title: "Servicio no disponible", status: 503, detail: "Identidad requiere claves JWT y persistencia configuradas." });
        const r = await controladorIdentidad.postLogout(await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      const autenticado = await app.identidad?.autenticar(typeof req.headers.authorization === "string" ? req.headers.authorization : undefined);
      const usuario = autenticado?.usuarioId;
      if (req.method === "POST" && url.pathname === "/api/v1/alerts") {
        if (!usuario) return enviar(401, { type: "about:blank", title: "No autenticado", status: 401, detail: "Se requiere un token de acceso válido." });
        const r = await c.postAlerta(usuario, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      if (req.method === "POST" && url.pathname === "/api/v1/pets") {
        if (!usuario) return enviar(401, { type: "about:blank", title: "No autenticado", status: 401, detail: "Se requiere un token de acceso válido." });
        const r = await app.perfiles.controlador.postMascota(usuario, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      if (req.method === "PUT" && url.pathname === "/api/v1/owners/me/location") {
        if (!usuario) return enviar(401, { type: "about:blank", title: "No autenticado", status: 401, detail: "Se requiere un token de acceso válido." });
        const r = await app.perfiles.controlador.putUbicacion(usuario, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      const m = url.pathname.match(/^\/api\/v1\/alerts\/([^/]+)\/status$/);
      if (m && req.method === "GET") { const r = await c.getEstado(m[1]!); return enviar(r.estado, r.cuerpo); }
      if (m && req.method === "PATCH") {
        if (!usuario) return enviar(401, { type: "about:blank", title: "No autenticado", status: 401, detail: "Se requiere un token de acceso válido." });
        const r = await c.patchEstado(usuario, m[1]!, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      const avistamiento = url.pathname.match(/^\/api\/v1\/alerts\/([^/]+)\/sightings$/);
      if (avistamiento && req.method === "POST") {
        if (!usuario) return enviar(401, { type: "about:blank", title: "No autenticado", status: 401, detail: "Se requiere un token de acceso válido." });
        const r = await c.postAvistamiento(usuario, avistamiento[1]!, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      enviar(404, { title: "No encontrado", status: 404 });
    } catch { enviar(400, { title: "Solicitud no válida", status: 400 }); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const puerto = Number(process.env.PORT ?? 3000);
  const privada = process.env.JWT_PRIVATE_KEY;
  const publica = process.env.JWT_PUBLIC_KEY;
  if (process.env.DATABASE_URL && (!privada || !publica)) throw new Error("JWT_PRIVATE_KEY y JWT_PUBLIC_KEY deben configurarse para iniciar la API.");
  const iniciar = process.env.DATABASE_URL
    ? crearAplicacionPg(process.env.DATABASE_URL, privada && publica ? { privada, publica } : undefined)
    : Promise.resolve(crearAplicacion({ emisorIdentidad: privada && publica ? new EmisorTokensJose(privada, publica) : undefined }));
  void iniciar.then((app) => crearServidor(app).listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`)));
}
