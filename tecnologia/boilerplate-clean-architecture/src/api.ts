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
export function crearServidor(app: AplicacionHttp, replicaId = process.env.REPLICA_ID ?? "a"): Express {
  const servidor = express();
  servidor.disable("x-powered-by");
  servidor.use((_req, res, next) => {
    res.setHeader("X-Replica-Id", replicaId);
    next();
  });
  servidor.use(express.json({ limit: "100kb" }));
  servidor.use("/docs", swaggerUi.serve, swaggerUi.setup(especificacionOpenApi, { swaggerOptions: { persistAuthorization: true } }));

  servidor.get("/health/live", (_req, res) => res.status(200).json({ estado: "ok" }));
  servidor.get("/health/ready", async (_req, res) => {
    if (!("pool" in app)) { res.status(200).json({ estado: "ok" }); return; }
    try { await app.pool.query("SELECT 1"); res.status(200).json({ estado: "ok" }); }
    catch { problema(res, 503, "Servicio no disponible", "La base de datos no está disponible.", "/health/ready"); }
  });
  servidor.get("/metrics", (_req, res) => {
    const feed = app.publicaciones.cache.metricas();
    const estado = app.alertas.cacheEstado.metricas();
    res.type("text/plain; version=0.0.4; charset=utf-8").send([
      "# TYPE rimaypet_feed_cache_hits_total counter",
      `rimaypet_feed_cache_hits_total ${feed.aciertos}`,
      "# TYPE rimaypet_feed_cache_misses_total counter",
      `rimaypet_feed_cache_misses_total ${feed.fallos}`,
      "# TYPE rimaypet_feed_cache_invalidations_total counter",
      `rimaypet_feed_cache_invalidations_total ${feed.invalidaciones}`,
      "# TYPE rimaypet_feed_db_queries_total counter",
      `rimaypet_feed_db_queries_total ${feed.consultas}`,
      "# TYPE rimaypet_feed_db_query_duration_ms_total counter",
      `rimaypet_feed_db_query_duration_ms_total ${feed.duracionConsultaMs}`,
      "# TYPE rimaypet_alert_status_cache_hits_total counter",
      `rimaypet_alert_status_cache_hits_total ${estado.aciertos}`,
      "# TYPE rimaypet_alert_status_cache_misses_total counter",
      `rimaypet_alert_status_cache_misses_total ${estado.fallos}`,
      "# TYPE rimaypet_alert_status_cache_invalidations_total counter",
      `rimaypet_alert_status_cache_invalidations_total ${estado.invalidaciones}`,
      "",
    ].join("\n"));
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

  servidor.get("/api/v1/pets", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.getMascotas(res.locals.usuarioId as string));
  });
  servidor.post("/api/v1/pets", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.postMascota(res.locals.usuarioId as string, req.body));
  });
  servidor.get("/api/v1/pets/:id", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.getMascota(res.locals.usuarioId as string, String(req.params.id)));
  });
  servidor.patch("/api/v1/pets/:id", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.patchMascota(res.locals.usuarioId as string, String(req.params.id), req.body));
  });
  servidor.put("/api/v1/owners/me/location", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.putUbicacion(res.locals.usuarioId as string, req.body));
  });
  servidor.put("/api/v1/owners/me/push-subscription", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.notificaciones.controlador.putSuscripcion(res.locals.usuarioId as string, req.body));
  });
  servidor.post("/api/v1/media/upload-url", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.postUrlSubida(req.body));
  });
  servidor.put("/api/v1/media/local/:id", express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "10mb" }), async (req, res) => {
    const almacen = app.publicaciones.almacen;
    const tipo = typeof req.query.tipo === "string" ? req.query.tipo : "";
    const tamanio = Number(req.query.tamanio); const vence = Number(req.query.vence);
    const firma = typeof req.query.firma === "string" ? req.query.firma : "";
    const contenido = req.body instanceof Uint8Array ? req.body : new Uint8Array();
    if (!almacen.guardarLocal || req.get("content-type") !== tipo || !await almacen.guardarLocal(String(req.params.id), tipo, tamanio, vence, firma, contenido)) {
      problema(res, 403, "URL no válida", "La URL de subida es inválida, venció o ya fue utilizada.", req.originalUrl); return;
    }
    res.sendStatus(204);
  });
  servidor.get("/api/v1/media/local/:id", async (req, res) => {
    const medio = await app.publicaciones.almacen.leerLocal?.(String(req.params.id));
    if (!medio) { problema(res, 404, "No encontrado", "El medio no existe.", req.originalUrl); return; }
    res.type(medio.tipo).send(Buffer.from(medio.contenido));
  });
  servidor.post("/api/v1/posts", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.postPublicacion(res.locals.usuarioId as string, req.body));
  });
  servidor.post("/api/v1/follows/:petId", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.postSeguir(res.locals.usuarioId as string, String(req.params.petId)));
  });
  servidor.delete("/api/v1/follows/:petId", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.deleteSeguir(res.locals.usuarioId as string, String(req.params.petId)));
  });
  servidor.get("/api/v1/feed", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.getFeed(res.locals.usuarioId as string, req.query.cursor, req.query.limit));
  });
  servidor.post("/api/v1/alerts", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.alertas.controlador.postAlerta(res.locals.usuarioId as string, req.body, req.get("Idempotency-Key")));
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
    ? crearAplicacionPg(process.env.DATABASE_URL, privada && publica ? { privada, publica } : undefined, undefined, { escucharInvalidaciones: true })
    : Promise.resolve(crearAplicacion({ emisorIdentidad: privada && publica ? new EmisorTokensJose(privada, publica) : undefined }));
  void iniciar.then((app) => {
    const servidor = crearServidor(app).listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`));
    const detener = () => servidor.close(() => {
      if ("pool" in app) void app.listenerCache?.cerrar().finally(() => app.pool.end());
    });
    process.once("SIGINT", detener);
    process.once("SIGTERM", detener);
  }).catch(() => { console.error("No se pudo iniciar la API."); process.exitCode = 1; });
}
