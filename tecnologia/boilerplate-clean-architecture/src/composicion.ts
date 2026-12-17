import { randomUUID } from "node:crypto";
import { BandejaMemoria } from "./compartido/eventos/bandeja-memoria.ts";
import { UnidadDeTrabajoMemoria } from "./compartido/eventos/unidad-de-trabajo.ts";
import { Despachador } from "./compartido/eventos/despachador.ts";
import { crearModuloPerfiles } from "./modulos/perfiles/index.ts";
import { crearModuloAlertas } from "./modulos/alertas/index.ts";
import { crearModuloNotificaciones } from "./modulos/notificaciones/index.ts";
import { ServicioPushSimulado } from "./modulos/notificaciones/infraestructura/servicio-push-simulado.ts";
import { crearPool } from "./compartido/bd/pool.ts";
import { ejecutarMigraciones } from "./compartido/bd/migraciones.ts";
import { BandejaPg } from "./compartido/eventos/bandeja-pg.ts";
import { UnidadDeTrabajoPg } from "./compartido/eventos/unidad-de-trabajo-pg.ts";
import { RegistroProcesadosPg } from "./compartido/eventos/idempotencia-pg.ts";
import { RepositorioPerfilesPg } from "./modulos/perfiles/infraestructura/repositorio-perfiles-pg.ts";
import { RepositorioReportesPg } from "./modulos/alertas/infraestructura/repositorio-reportes-pg.ts";
import { crearModuloIdentidad } from "./modulos/identidad/index.ts";
import type { IdentidadFachada } from "./modulos/identidad/index.ts";
import type { EmisorTokens } from "./modulos/identidad/aplicacion/ports.ts";
import { HasheadorArgon2id } from "./modulos/identidad/infraestructura/hasheador-argon2id.ts";
import { GestorTokensRenovacionSeguro } from "./modulos/identidad/infraestructura/tokens-renovacion.ts";
import { RepositorioUsuariosMemoria, RepositorioTokensRenovacionMemoria, LimitadorInicioSesionMemoria } from "./modulos/identidad/infraestructura/repositorios-memoria.ts";
import { RepositorioUsuariosPg, RepositorioTokensRenovacionPg, LimitadorInicioSesionPg } from "./modulos/identidad/infraestructura/repositorios-pg.ts";
import { EmisorTokensJose } from "./modulos/identidad/infraestructura/emisor-tokens-jose.ts";
import { RegistroProcesadosMemoria } from "./compartido/eventos/idempotencia.ts";
import type { ServicioPush } from "./modulos/notificaciones/aplicacion/casos-de-uso.ts";
import { RepositorioSuscripcionesPushPg } from "./modulos/notificaciones/infraestructura/repositorio-suscripciones-pg.ts";
import { ServicioWebPush } from "./modulos/notificaciones/infraestructura/servicio-web-push.ts";
import { crearModuloPublicaciones } from "./modulos/publicaciones/index.ts";
import { RepositorioPublicacionesPg } from "./modulos/publicaciones/infraestructura/repositorio-publicaciones-pg.ts";
import { RepositorioPublicacionesMemoria } from "./modulos/publicaciones/infraestructura/repositorio-publicaciones-memoria.ts";
import { AlmacenLocal, AlmacenR2 } from "./modulos/publicaciones/infraestructura/almacen-medios.ts";
import { ListenerCachePostgres } from "./compartido/eventos/listener-cache-postgres.ts";
import { NotificadorCacheFeedPg } from "./modulos/publicaciones/infraestructura/notificador-cache-feed-pg.ts";
import { NotificadorCacheEstadoPg } from "./modulos/alertas/infraestructura/notificador-cache-estado-pg.ts";
import { crearModuloMensajeria } from "./modulos/mensajeria/index.ts";
import { RepositorioMensajeriaPg } from "./modulos/mensajeria/infraestructura/repositorio-mensajeria-pg.ts";
import { NotificadorMensajesPg } from "./modulos/mensajeria/infraestructura/notificador-mensajes-pg.ts";
import { ListenerMensajesPg } from "./modulos/mensajeria/infraestructura/listener-mensajes-pg.ts";

/** Raíz de composición: único lugar que conoce las implementaciones concretas. */
export function crearAplicacion(opciones: { emisorIdentidad?: EmisorTokens } = {}) {
  const bandeja = new BandejaMemoria();
  const uow = new UnidadDeTrabajoMemoria(bandeja);
  const procesados = new RegistroProcesadosMemoria();
  const perfiles = crearModuloPerfiles(randomUUID, undefined, procesados);
  const alertas = crearModuloAlertas({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
  const publicaciones = crearModuloPublicaciones({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString(), repositorio: new RepositorioPublicacionesMemoria(), almacen: crearAlmacenMedios() });
  const mensajeria = crearModuloMensajeria({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
  const despachador = new Despachador(bandeja);
  const push = new ServicioPushSimulado();
  const notificaciones = crearModuloNotificaciones({ perfiles, push, procesados: new RegistroProcesadosMemoria(), despachador });
  if (opciones.emisorIdentidad) {
    const identidad = crearModuloIdentidad({ usuarios: new RepositorioUsuariosMemoria(), renovaciones: new RepositorioTokensRenovacionMemoria(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: opciones.emisorIdentidad, limitador: new LimitadorInicioSesionMemoria(), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    return { bandeja, uow, perfiles, alertas, publicaciones, mensajeria, despachador, push, notificaciones, identidad };
  }
  return { bandeja, uow, perfiles, alertas, publicaciones, mensajeria, despachador, push, notificaciones, identidad: null as IdentidadFachada | null };
}
/** Ensambla los adaptadores PostgreSQL y aplica las migraciones pendientes al iniciar. */
export async function crearAplicacionPg(databaseUrl: string, clavesJwt?: { privada: string; publica: string }, servicioPushForzado?: ServicioPush, opciones: { escucharInvalidaciones?: boolean; escucharMensajes?: boolean } = {}) {
  const pool = crearPool(databaseUrl);
  let listenerCache: ListenerCachePostgres | undefined;
  let listenerMensajes: ListenerMensajesPg | undefined;
  try {
    await ejecutarMigraciones(pool);
    const bandeja = new BandejaPg(pool);
    const uow = new UnidadDeTrabajoPg(pool);
    const procesados = new RegistroProcesadosPg(pool);
    const perfiles = crearModuloPerfiles(randomUUID, new RepositorioPerfilesPg(pool), procesados);
    const alertas = crearModuloAlertas({ perfiles, uow, repositorio: new RepositorioReportesPg(pool), generarId: randomUUID, ahora: () => new Date().toISOString(), notificadorCache: new NotificadorCacheEstadoPg() });
    const publicaciones = crearModuloPublicaciones({ perfiles, uow, repositorio: new RepositorioPublicacionesPg(pool), generarId: randomUUID, ahora: () => new Date().toISOString(), almacen: crearAlmacenMedios(), notificadorCache: new NotificadorCacheFeedPg() });
    const mensajeria = crearModuloMensajeria({ perfiles, uow, repositorio: new RepositorioMensajeriaPg(pool), notificador: new NotificadorMensajesPg(), generarId: randomUUID, ahora: () => new Date().toISOString() });
    const despachador = new Despachador(bandeja);
    const suscripcionesPush = new RepositorioSuscripcionesPushPg(pool);
    const push = servicioPushForzado ?? crearServicioPush(suscripcionesPush);
    const notificaciones = crearModuloNotificaciones({ perfiles, push, procesados, despachador, suscripciones: suscripcionesPush });
    if (opciones.escucharInvalidaciones) {
      listenerCache = new ListenerCachePostgres(pool, () => publicaciones.cache.invalidarTodo(), (id) => alertas.cacheEstado.invalidar(id));
      await listenerCache.iniciar();
    }
    if (opciones.escucharMensajes) {
      listenerMensajes = new ListenerMensajesPg(pool, mensajeria);
      await listenerMensajes.iniciar();
    }
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    const identidad = clavesJwt ? crearModuloIdentidad({ usuarios: new RepositorioUsuariosPg(pool), renovaciones: new RepositorioTokensRenovacionPg(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: new EmisorTokensJose(clavesJwt.privada, clavesJwt.publica), limitador: new LimitadorInicioSesionPg(pool), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() }) : null;
    return { pool, bandeja, uow, perfiles, alertas, publicaciones, mensajeria, despachador, push, notificaciones, listenerCache, listenerMensajes, identidad };
  } catch (error) {
    const cierres = await Promise.allSettled([listenerCache?.cerrar(), listenerMensajes?.cerrar()]);
    await pool.end();
    const erroresCierre = cierres.filter((resultado): resultado is PromiseRejectedResult => resultado.status === "rejected");
    if (erroresCierre.length > 0) {
      throw new AggregateError([error, ...erroresCierre.map((resultado) => resultado.reason)], "Falló el inicio de la aplicación y el cierre de sus listeners.");
    }
    throw error;
  }
}

function crearAlmacenMedios() {
  if (process.env.MEDIA_ADAPTER === "r2") {
    const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
    if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error("Falta configurar el endpoint, bucket o credenciales de R2.");
    return new AlmacenR2({ endpoint: R2_ENDPOINT, bucket: R2_BUCKET, accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, region: process.env.R2_REGION || undefined, publicBaseUrl: process.env.R2_PUBLIC_BASE_URL || undefined });
  }
  return new AlmacenLocal(process.env.MEDIA_PUBLIC_BASE_URL || `http://localhost:${process.env.PORT ?? 3000}`, process.env.MEDIA_LOCAL_SECRET || process.env.JWT_PRIVATE_KEY || randomUUID(), process.env.LOCAL_MEDIA_DIR || undefined);
}

function crearServicioPush(suscripciones: RepositorioSuscripcionesPushPg): ServicioPush {
  if (process.env.PUSH_SIMULADO === "true") return new ServicioPushSimulado(process.env.PUSH_SIMULADO_FALLA === "true");
  const publica = process.env.VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!publica || !privada) throw new Error("VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY deben configurarse o activar PUSH_SIMULADO.");
  return new ServicioWebPush(suscripciones, { publica, privada, sujeto: process.env.VAPID_SUBJECT ?? "mailto:admin@rimaypet.local" });
}
export type Aplicacion = ReturnType<typeof crearAplicacion>;
