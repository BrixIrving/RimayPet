import express, { type Express, type Request, type Response, type RequestHandler, type ErrorRequestHandler } from "express";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Server } from "node:http";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";
import { WebSocket, WebSocketServer } from "ws";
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

  servidor.get("/api/v1/auth/me", requerirAutenticacion, async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.getActual(res.locals.usuarioId as string));
  });
  servidor.put("/api/v1/auth/me/email", requerirAutenticacion, async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.putCorreo(res.locals.usuarioId as string, req.body));
  });
  servidor.put("/api/v1/auth/me/password", requerirAutenticacion, async (req, res) => {
    if (!controladorIdentidad) { sinIdentidad(res); return; }
    responderControlador(res, req, await controladorIdentidad.putContrasena(res.locals.usuarioId as string, req.body));
  });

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
  servidor.get("/api/v1/owners/me/profile", requerirAutenticacion, async (req, res) => {
    const usuarioId = res.locals.usuarioId as string;
    const perfil = await app.perfiles.controlador.getPerfil(usuarioId);
    if (perfil.estado !== 404 || !controladorIdentidad) {
      responderControlador(res, req, perfil);
      return;
    }

    const cuenta = await controladorIdentidad.getActual(usuarioId);
    if (cuenta.estado !== 200) {
      responderControlador(res, req, cuenta);
      return;
    }
    const cuerpoCuenta = cuenta.cuerpo;
    const correo = cuerpoCuenta && typeof cuerpoCuenta === "object" && "correo" in cuerpoCuenta &&
      typeof cuerpoCuenta.correo === "string" ? cuerpoCuenta.correo : null;
    if (correo === null) {
      problema(res, 500, "Error interno", "No se pudo inicializar el perfil de la cuenta.", req.originalUrl);
      return;
    }

    await app.perfiles.asegurarPropietario(usuarioId, correo.split("@")[0] || "Dueño");
    responderControlador(res, req, await app.perfiles.controlador.getPerfil(usuarioId));
  });
  servidor.patch("/api/v1/owners/me/profile", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.patchPerfil(res.locals.usuarioId as string, req.body));
  });
  servidor.get("/api/v1/owners/discover/pets", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.perfiles.controlador.getMascotasPublicas(res.locals.usuarioId as string));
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
  servidor.get("/api/v1/follows", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.publicaciones.controlador.getSeguimientos(res.locals.usuarioId as string));
  });
  servidor.post("/api/v1/conversations", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.mensajeria.controlador.postConversacion(res.locals.usuarioId as string, req.body));
  });
  servidor.get("/api/v1/conversations", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.mensajeria.controlador.getConversaciones(res.locals.usuarioId as string));
  });
  servidor.get("/api/v1/conversations/:id/messages", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.mensajeria.controlador.getMensajes(
      res.locals.usuarioId as string,
      String(req.params.id),
      req.query.cursor,
      req.query.limit,
    ));
  });
  servidor.post("/api/v1/conversations/:id/messages", requerirAutenticacion, async (req, res) => {
    responderControlador(res, req, await app.mensajeria.controlador.postMensaje(
      res.locals.usuarioId as string,
      String(req.params.id),
      req.body,
    ));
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

export function adjuntarWebSocket(servidor: Server, app: AplicacionHttp): WebSocketServer {
  const ws = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  const origenesPermitidos = new Set((process.env.WS_ALLOWED_ORIGINS ?? "").split(",").map((origen) => origen.trim()).filter(Boolean));
  servidor.on("upgrade", (req, socket, head) => {
    let url: URL;
    try {
      url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    } catch {
      socket.destroy();
      return;
    }
    if (url.pathname !== "/ws") {
      socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    const origen = req.headers.origin;
    if (origenesPermitidos.size > 0 && (!origen || !origenesPermitidos.has(origen))) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    ws.handleUpgrade(req, socket, head, (conexion) => ws.emit("connection", conexion, req));
  });

  ws.on("connection", (conexion) => {
    let cancelarSuscripcion: (() => void) | undefined;
    let autenticado = false;
    const timeoutAutenticacion = setTimeout(() => conexion.close(4401, "Autenticación requerida"), 5000);
    const latido = setInterval(() => {
      if (conexion.readyState === WebSocket.OPEN) conexion.send(JSON.stringify({ tipo: "ping" }));
    }, 30_000);
    const limpiar = () => {
      clearTimeout(timeoutAutenticacion);
      clearInterval(latido);
      cancelarSuscripcion?.();
    };
    conexion.on("message", async (datos) => {
      let mensaje: unknown;
      try {
        mensaje = JSON.parse(datos.toString());
      } catch {
        conexion.close(4400, "Mensaje JSON inválido");
        return;
      }
      if (!mensaje || typeof mensaje !== "object") {
        conexion.close(4400, "Tipo de mensaje no admitido");
        return;
      }
      if (!autenticado) {
        const credencial = mensaje as { tipo?: unknown; accessToken?: unknown };
        if (credencial.tipo !== "autenticar" || typeof credencial.accessToken !== "string") {
          conexion.close(4401, "Autenticación requerida");
          return;
        }
        try {
          const identidad = await app.identidad?.autenticar(`Bearer ${credencial.accessToken}`);
          if (!identidad) {
            conexion.close(4401, "Token inválido");
            return;
          }
          autenticado = true;
          cancelarSuscripcion = app.mensajeria.suscribir(identidad.usuarioId, (nuevoMensaje) => {
            if (conexion.readyState === WebSocket.OPEN) conexion.send(JSON.stringify({ tipo: "mensaje_nuevo", mensaje: nuevoMensaje }));
          });
          clearTimeout(timeoutAutenticacion);
          conexion.send(JSON.stringify({ tipo: "autenticado" }));
        } catch {
          conexion.close(1011, "No se pudo autenticar");
        }
        return;
      }
      const datosMensaje = mensaje as { tipo?: unknown };
      if (datosMensaje.tipo === "pong") return;
      conexion.close(4400, "Tipo de mensaje no admitido");
    });
    conexion.on("close", limpiar);
    conexion.on("error", limpiar);
  });
  return ws;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const puerto = Number(process.env.PORT ?? 3000);
  const privada = process.env.JWT_PRIVATE_KEY;
  const publica = process.env.JWT_PUBLIC_KEY;
  if (process.env.DATABASE_URL && (!privada || !publica)) throw new Error("JWT_PRIVATE_KEY y JWT_PUBLIC_KEY deben configurarse para iniciar la API.");
  const iniciar = process.env.DATABASE_URL
    ? crearAplicacionPg(process.env.DATABASE_URL, privada && publica ? { privada, publica } : undefined, undefined, { escucharInvalidaciones: true, escucharMensajes: true })
    : Promise.resolve(crearAplicacion({ emisorIdentidad: privada && publica ? new EmisorTokensJose(privada, publica) : undefined }));
  void iniciar.then((app) => {
    const servidor = crearServidor(app).listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`));
    const canalMensajeria = adjuntarWebSocket(servidor, app);
    const detener = () => {
      canalMensajeria.clients.forEach((conexion) => conexion.close(1001, "Servidor en cierre"));
      canalMensajeria.close();
      servidor.close(() => {
        if ("pool" in app) {
          void Promise.all([app.listenerCache?.cerrar(), app.listenerMensajes?.cerrar()])
            .then(() => app.pool.end())
            .catch((error: unknown) => {
              console.error("No se pudieron cerrar limpiamente los listeners de PostgreSQL.", error);
              return app.pool.end();
            });
        }
      });
    };
    process.once("SIGINT", detener);
    process.once("SIGTERM", detener);
  }).catch(() => { console.error("No se pudo iniciar la API."); process.exitCode = 1; });
}
