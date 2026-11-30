// Fachada pública del módulo Notificaciones.
import { ProcesarMascotaPerdidaReportada } from "./aplicacion/casos-de-uso.ts";
import type { ServicioPush } from "./aplicacion/casos-de-uso.ts";
import type { PerfilesFachada } from "../perfiles/index.ts";
import type { RegistroProcesados } from "../../compartido/eventos/idempotencia.ts";
import type { Despachador } from "../../compartido/eventos/despachador.ts";

export function crearModuloNotificaciones(o: { perfiles: PerfilesFachada; push: ServicioPush; procesados: RegistroProcesados; despachador: Despachador }): void {
  const caso = new ProcesarMascotaPerdidaReportada(o.push, { enRadio: (la, lo, r) => o.perfiles.destinatariosEnRadio(la, lo, r) }, o.procesados);
  o.despachador.suscribir("MascotaPerdidaReportada", async (e) => { await caso.ejecutar(e); });
}
