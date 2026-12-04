import express, { type Express, type Request, type Response, type RequestHandler, type ErrorRequestHandler } from "express";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";
import { crearAplicacion, crearAplicacionPg } from "./composicion.ts";
import type { Aplicacion } from "./composicion.ts";
import { EmisorTokensJose } from "./modulos/identidad/infraestructura/emisor-tokens-jose.ts";

type AplicacionHttp = Aplicacion | Awaited<ReturnType<typeof crearAplicacionPg>>;
interface ProblemaHttp { type: string; title: string; status: number; detail: string; instance?: string; }

const rutaOpenApi = resolve(dirname(fileURLToPath(import.meta.url)), "../openapi.yaml");
const especificacionOpenApi = parse(readFileSync(rutaOpenApi, "utf8")) as Record<string, unknown>;

function problema(res: Response, status: number, title: string, detail: string, instance?: string): void {
  const body: ProblemaHttp = { type: "about:blank", title, status, detail };
  if (instance) body.instance = instance;
  res.status(status).type("application/problem+json").json(body);
}

function responderControlador(res: Response, req: Request, respuesta: { estado: number; cuerpo?: unknown }): void {
  if (respuesta.estado === 204 || respuesta.cuerpo === undefined) { res.sendStatus(respuesta.estado); return; }
  if (respuesta.estado >= 400) {
    const original = respuesta.cuerpo && typeof respuesta.cuerpo === "object" ? respuesta.cuerpo as Partial<ProblemaHttp> : {};
    problema(res, respuesta.estado, original.title ?? "Error", original.detail ?? "La solicitud no pudo procesarse.", req.originalUrl);
    return;
  }
  res.status(respuesta.estado).json(respuesta.cuerpo);
}

/** Express adapta HTTP a las fachadas y controladores; la lógica de dominio sigue fuera de Express. */
export function crearServidor(app: AplicacionHttp): Express {
  const servidor = express();
  servidor.disable("x-powered-by");
  servidor.use(express.json({ limit: "100kb" }));
  servidor.use("/docs", swaggerUi.serve, swaggerUi.setup(especificacionOpenApi, { swaggerOptions: { persistAuthorization: true } }));

  servidor.get("/health/live", (_req, res) => res.status(200).json({ estado: "ok" }));
  servidor.get("/health/ready", async (_req, res) => {
    if (!("pool" in app)) { res.status(200).json({ estado: "ok" }); return; }
    try { await app.pool.query("SELECT 1"); res.status(200).json({ estado: "ok" }); }
    catch { problema(res, 503, "Servicio no disponible", "La base de datos no está disponible.", "/health/ready"); }
  });

  const identidad = app.identidad;
  const controladorIdentidad = identidad?.controlador;
  const sinIdentidad = (res: Response) => problema(res, 503, "Servicio no disponible", "Identidad requiere claves JWT y persistencia configuradas.");
  servidor.post("/api/v1/auth/register", async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.postRegistro(req.body));
  });
  servidor.post("/api/v1/auth/login", async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.postLogin(req.body, req.ip || req.socket.remoteAddress || "desconocida"));
  });
  servidor.post("/api/v1/auth/refresh", async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.postRefresh(req.body));
  });
  servidor.post("/api/v1/auth/logout", async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.postLogout(req.body));
  });

  const requerirAutenticacion: RequestHandler = async (req, res, next) => {
    if (!identidad) { problema(res, 401, "No autenticado", "Se requiere un token de acceso válido.", req.originalUrl); return; }
    const autenticado = await identidad.autenticar(req.get("authorization"));
    if (!autenticado) { problema(res, 401, "No autenticado", "Se requiere un token de acceso válido.", req.originalUrl); return; }
    res.locals.usuarioId = autenticado.usuarioId;
    next();
  };

  servidor.post("/api/v1/pets", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.postMascota(res.locals.usuarioId as string, req.body));
  });
  servidor.put("/api/v1/owners/me/location", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.putUbicacion(res.locals.usuarioId as string, req.body));
  });
  servidor.put("/api/v1/owners/me/push-subscription", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.notificaciones.controlador.putSuscripcion(res.locals.usuarioId as string, req.body));
  });
  servidor.post("/api/v1/alerts", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.alertas.controlador.postAlerta(res.locals.usuarioId as string, req.body));
  });
  servidor.get("/api/v1/alerts/:id/status", async (req, res) => {
    responderControlador(res, req, await app.alertas.controlador.getEstado(String(req.params.id)));
  });
  servidor.patch("/api/v1/alerts/:id/status", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.alertas.controlador.patchEstado(res.locals.usuarioId as string, String(req.params.id), req.body));
  });
  servidor.post("/api/v1/alerts/:id/sightings", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.alertas.controlador.postAvistamiento(res.locals.usuarioId as string, String(req.params.id), req.body));
  });

  servidor.use((req, res) => problema(res, 404, "No encontrado", "La ruta solicitada no existe.", req.originalUrl));
  const erroresExpress: ErrorRequestHandler = (error: unknown, req, res, _next) => {
    const err = error as { status?: number; type?: string; message?: string };
    if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
      problema(res, 400, "Solicitud no válida", "El cuerpo JSON no tiene un formato válido.", req.originalUrl); return;
    }
    if (err?.status === 413) { problema(res, 413, "Contenido demasiado grande", "El cuerpo excede el límite permitido.", req.originalUrl); return; }
    problema(res, 500, "Error interno", "Ocurrió un error inesperado.", req.originalUrl);
  };
  servidor.use(erroresExpress);
  return servidor;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const puerto = Number(process.env.PORT ?? 3000);
  const privada = process.env.JWT_PRIVATE_KEY;
  const publica = process.env.JWT_PUBLIC_KEY;
  if (process.env.DATABASE_URL && (!privada || !publica)) throw new Error("JWT_PRIVATE_KEY y JWT_PUBLIC_KEY deben configurarse para iniciar la API.");
  const iniciar = process.env.DATABASE_URL
    ? crearAplicacionPg(process.env.DATABASE_URL, privada && publica ? { privada, publica } : undefined)
    : Promise.resolve(crearAplicacion({ emisorIdentidad: privada && publica ? new EmisorTokensJose(privada, publica) : undefined }));
  void iniciar.then((app) => crearServidor(app).listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`)))
    .catch(() => { console.error("No se pudo iniciar la API."); process.exitCode = 1; });
}
