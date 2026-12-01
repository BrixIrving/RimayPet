import { randomUUID } from "node:crypto";
import { BandejaMemoria } from "./compartido/eventos/bandeja-memoria.ts";
import { UnidadDeTrabajoMemoria } from "./compartido/eventos/unidad-de-trabajo.ts";
import { Despachador } from "./compartido/eventos/despachador.ts";
import { RegistroProcesadosMemoria } from "./compartido/eventos/idempotencia.ts";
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

/** Raíz de composición: único lugar que conoce las implementaciones concretas. */
export function crearAplicacion() {
  const bandeja = new BandejaMemoria();
  const uow = new UnidadDeTrabajoMemoria(bandeja);
  const perfiles = crearModuloPerfiles(randomUUID);
  const alertas = crearModuloAlertas({ perfiles, uow, generarId: randomUUID, ahora: () => new Date().toISOString() });
  const despachador = new Despachador(bandeja);
  const push = new ServicioPushSimulado();
  crearModuloNotificaciones({ perfiles, push, procesados: new RegistroProcesadosMemoria(), despachador });
  return { bandeja, uow, perfiles, alertas, despachador, push };
}
/** Ensambla los adaptadores PostgreSQL y aplica las migraciones pendientes al iniciar. */
export async function crearAplicacionPg(databaseUrl: string) {
  const pool = crearPool(databaseUrl);
  try {
    await ejecutarMigraciones(pool);
    const bandeja = new BandejaPg(pool);
    const uow = new UnidadDeTrabajoPg(pool);
    const perfiles = crearModuloPerfiles(randomUUID, new RepositorioPerfilesPg(pool));
    const alertas = crearModuloAlertas({ perfiles, uow, repositorio: new RepositorioReportesPg(pool), generarId: randomUUID, ahora: () => new Date().toISOString() });
    const despachador = new Despachador(bandeja);
    const push = new ServicioPushSimulado();
    crearModuloNotificaciones({ perfiles, push, procesados: new RegistroProcesadosPg(pool), despachador });
    return { pool, bandeja, uow, perfiles, alertas, despachador, push };
  } catch (error) {
    await pool.end();
    throw error;
  }
}
export type Aplicacion = ReturnType<typeof crearAplicacion>;
