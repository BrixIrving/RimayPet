// Fachada pública del módulo Alertas.
import { ActualizarEstadoReporte, ConsultarEstado, RegistrarAvistamiento, ReportarMascotaPerdida } from "./aplicacion/casos-de-uso.ts";
import type { Dependencias } from "./aplicacion/casos-de-uso.ts";
import { ControladorAlertas } from "./presentacion/controlador-alertas.ts";
import { RepositorioReportesMemoria } from "./infraestructura/repositorio-reportes-memoria.ts";
import { ConsultaMascotasPerfiles } from "./infraestructura/consulta-mascotas-perfiles.ts";
import type { PerfilesFachada } from "../perfiles/index.ts";
import type { UnidadDeTrabajo } from "../../compartido/eventos/unidad-de-trabajo.ts";
import type { RepositorioReportes } from "./aplicacion/ports.ts";
import type { CacheEstado, NotificadorCacheEstado } from "./aplicacion/ports.ts";
import { CacheEstadoMemoria } from "./infraestructura/cache-estado-memoria.ts";

export interface AlertasFachada { controlador: ControladorAlertas; cacheEstado: CacheEstado; }
export function crearModuloAlertas(o: { perfiles: PerfilesFachada; uow: UnidadDeTrabajo; generarId: () => string; ahora: () => string; repositorio?: RepositorioReportes; cacheEstado?: CacheEstado; notificadorCache?: NotificadorCacheEstado }): AlertasFachada {
  const repositorio = o.repositorio ?? new RepositorioReportesMemoria();
  const cacheEstado = o.cacheEstado ?? new CacheEstadoMemoria();
  const d: Dependencias = { repositorio, mascotas: new ConsultaMascotasPerfiles(o.perfiles), uow: o.uow, generarId: o.generarId, ahora: o.ahora, cacheEstado, notificadorCache: o.notificadorCache };
  return { cacheEstado, controlador: new ControladorAlertas(new ReportarMascotaPerdida(d), new ActualizarEstadoReporte(d), new ConsultarEstado(repositorio, cacheEstado), new RegistrarAvistamiento(d)) };
}
