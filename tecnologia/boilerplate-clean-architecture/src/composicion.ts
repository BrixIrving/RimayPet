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

/** Raíz de composición: único lugar que conoce las implementaciones concretas. */
export function crearAplicacion(opciones: { emisorIdentidad?: EmisorTokens } = {}) {
  const bandeja = new BandejaMemoria();
  const uow = new UnidadDeTrabajoMemoria(bandeja);
  const procesados = new RegistroProcesadosMemoria();
  const perfiles = crearModuloPerfiles(randomUUID, undefined, procesados);
  const alertas = crearModuloAlertas({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
  const despachador = new Despachador(bandeja);
  const push = new ServicioPushSimulado();
  const notificaciones = crearModuloNotificaciones({ perfiles, push, procesados: new RegistroProcesadosMemoria(), despachador });
  if (opciones.emisorIdentidad) {
    const identidad = crearModuloIdentidad({ usuarios: new RepositorioUsuariosMemoria(), renovaciones: new RepositorioTokensRenovacionMemoria(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: opciones.emisorIdentidad, limitador: new LimitadorInicioSesionMemoria(), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    return { bandeja, uow, perfiles, alertas, despachador, push, notificaciones, identidad };
  }
  return { bandeja, uow, perfiles, alertas, despachador, push, notificaciones, identidad: null as IdentidadFachada | null };
}
/** Ensambla los adaptadores PostgreSQL y aplica las migraciones pendientes al iniciar. */
export async function crearAplicacionPg(databaseUrl: string, clavesJwt?: { privada: string; publica: string }, servicioPushForzado?: ServicioPush) {
  const pool = crearPool(databaseUrl);
  try {
    await ejecutarMigraciones(pool);
    const bandeja = new BandejaPg(pool);
    const uow = new UnidadDeTrabajoPg(pool);
    const procesados = new RegistroProcesadosPg(pool);
    const perfiles = crearModuloPerfiles(randomUUID, new RepositorioPerfilesPg(pool), procesados);
    const alertas = crearModuloAlertas({ perfiles, uow, repositorio: new RepositorioReportesPg(pool), generarId: randomUUID, ahora: () => new Date().toISOString() });
    const despachador = new Despachador(bandeja);
    const suscripcionesPush = new RepositorioSuscripcionesPushPg(pool);
    const push = servicioPushForzado ?? crearServicioPush(suscripcionesPush);
    const notificaciones = crearModuloNotificaciones({ perfiles, push, procesados, despachador, suscripciones: suscripcionesPush });
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    const identidad = clavesJwt ? crearModuloIdentidad({ usuarios: new RepositorioUsuariosPg(pool), renovaciones: new RepositorioTokensRenovacionPg(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: new EmisorTokensJose(clavesJwt.privada, clavesJwt.publica), limitador: new LimitadorInicioSesionPg(pool), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() }) : null;
    return { pool, bandeja, uow, perfiles, alertas, despachador, push, notificaciones, identidad };
  } catch (error) {
    await pool.end();
    throw error;
  }
}

function crearServicioPush(suscripciones: RepositorioSuscripcionesPushPg): ServicioPush {
  if (process.env.PUSH_SIMULADO === "true") return new ServicioPushSimulado(process.env.PUSH_SIMULADO_FALLA === "true");
  const publica = process.env.VAPID_PUBLIC_KEY;
  const privada = process.env.VAPID_PRIVATE_KEY;
  if (!publica || !privada) throw new Error("VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY deben configurarse o activar PUSH_SIMULADO.");
  return new ServicioWebPush(suscripciones, { publica, privada, sujeto: process.env.VAPID_SUBJECT ?? "mailto:admin@rimaypet.local" });
}
export type Aplicacion = ReturnType<typeof crearAplicacion>;
