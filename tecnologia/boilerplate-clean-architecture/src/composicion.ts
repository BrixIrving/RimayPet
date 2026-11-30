import { randomUUID } from "node:crypto";
import { BandejaMemoria } from "./compartido/eventos/bandeja-memoria.ts";
import { UnidadDeTrabajoMemoria } from "./compartido/eventos/unidad-de-trabajo.ts";
import { Despachador } from "./compartido/eventos/despachador.ts";
import { RegistroProcesadosMemoria } from "./compartido/eventos/idempotencia.ts";
import { crearModuloPerfiles } from "./modulos/perfiles/index.ts";
import { crearModuloAlertas } from "./modulos/alertas/index.ts";
import { crearModuloNotificaciones } from "./modulos/notificaciones/index.ts";
import { ServicioPushSimulado } from "./modulos/notificaciones/infraestructura/servicio-push-simulado.ts";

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
export type Aplicacion = ReturnType<typeof crearAplicacion>;
