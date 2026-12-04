// Fachada pública del módulo Notificaciones.
import { ProcesarMascotaPerdidaReportada } from "./aplicacion/casos-de-uso.ts";
import type { ServicioPush } from "./aplicacion/casos-de-uso.ts";
import type { PerfilesFachada } from "../perfiles/index.ts";
import type { RegistroProcesados } from "../../compartido/eventos/idempotencia.ts";
import type { Despachador } from "../../compartido/eventos/despachador.ts";
import { RegistrarSuscripcionPush } from "./aplicacion/suscripciones.ts";
import type { RepositorioSuscripcionesPush } from "./aplicacion/ports.ts";
import { RepositorioSuscripcionesPushMemoria } from "./infraestructura/repositorio-suscripciones-memoria.ts";
import { ControladorNotificaciones } from "./presentacion/controlador-notificaciones.ts";

export interface NotificacionesFachada {
  controlador: ControladorNotificaciones;
  procesar(evento: import("../../compartido/eventos/evento.ts").EventoDominio): Promise<number>;
}

export function crearModuloNotificaciones(o: { perfiles: PerfilesFachada; push: ServicioPush; procesados: RegistroProcesados; despachador: Despachador; suscripciones?: RepositorioSuscripcionesPush }): NotificacionesFachada {
  const caso = new ProcesarMascotaPerdidaReportada(o.push, { enRadio: (la, lo, r) => o.perfiles.destinatariosEnRadio(la, lo, r) }, o.procesados);
  o.despachador.suscribir("MascotaPerdidaReportada", async (e) => { await caso.ejecutar(e); });
  const registrar = new RegistrarSuscripcionPush(o.suscripciones ?? new RepositorioSuscripcionesPushMemoria());
  return { controlador: new ControladorNotificaciones(registrar), procesar: (evento) => caso.ejecutar(evento) };
}
