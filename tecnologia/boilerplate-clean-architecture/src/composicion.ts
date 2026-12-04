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

/** Raíz de composición: único lugar que conoce las implementaciones concretas. */
export function crearAplicacion(opciones: { emisorIdentidad?: EmisorTokens } = {}) {
  const bandeja = new BandejaMemoria();
  const uow = new UnidadDeTrabajoMemoria(bandeja);
  const procesados = new RegistroProcesadosMemoria();
  const perfiles = crearModuloPerfiles(randomUUID, undefined, procesados);
  const alertas = crearModuloAlertas({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
  const despachador = new Despachador(bandeja);
  const push = new ServicioPushSimulado();
  crearModuloNotificaciones({ perfiles, push, procesados: new RegistroProcesadosMemoria(), despachador });
  if (opciones.emisorIdentidad) {
    const identidad = crearModuloIdentidad({ usuarios: new RepositorioUsuariosMemoria(), renovaciones: new RepositorioTokensRenovacionMemoria(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: opciones.emisorIdentidad, limitador: new LimitadorInicioSesionMemoria(), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    return { bandeja, uow, perfiles, alertas, despachador, push, identidad };
  }
  return { bandeja, uow, perfiles, alertas, despachador, push, identidad: null as IdentidadFachada | null };
}
/** Ensambla los adaptadores PostgreSQL y aplica las migraciones pendientes al iniciar. */
export async function crearAplicacionPg(databaseUrl: string, clavesJwt?: { privada: string; publica: string }) {
  const pool = crearPool(databaseUrl);
  try {
    await ejecutarMigraciones(pool);
    const bandeja = new BandejaPg(pool);
    const uow = new UnidadDeTrabajoPg(pool);
    const procesados = new RegistroProcesadosPg(pool);
    const perfiles = crearModuloPerfiles(randomUUID, new RepositorioPerfilesPg(pool), procesados);
    const alertas = crearModuloAlertas({ perfiles, uow, repositorio: new RepositorioReportesPg(pool), generarId: randomUUID, ahora: () => new Date().toISOString() });
    const despachador = new Despachador(bandeja);
    const push = new ServicioPushSimulado();
    crearModuloNotificaciones({ perfiles, push, procesados, despachador });
    despachador.suscribir("UsuarioRegistrado", (evento) => perfiles.consumirUsuarioRegistrado(evento));
    const identidad = clavesJwt ? crearModuloIdentidad({ usuarios: new RepositorioUsuariosPg(pool), renovaciones: new RepositorioTokensRenovacionPg(), hasheador: new HasheadorArgon2id(), gestorRenovacion: new GestorTokensRenovacionSeguro(), emisor: new EmisorTokensJose(clavesJwt.privada, clavesJwt.publica), limitador: new LimitadorInicioSesionPg(pool), unidadDeTrabajo: uow, generarId: randomUUID, ahora: () => new Date().toISOString() }) : null;
    return { pool, bandeja, uow, perfiles, alertas, despachador, push, identidad };
  } catch (error) {
    await pool.end();
    throw error;
  }
}
export type Aplicacion = ReturnType<typeof crearAplicacion>;
