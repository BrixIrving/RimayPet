import type { RepositorioSuscripcionesPush, SuscripcionPushDto } from "../aplicacion/ports.ts";

/** Adaptador de suscripciones para pruebas y ejecución local sin PostgreSQL. */
export class RepositorioSuscripcionesPushMemoria implements RepositorioSuscripcionesPush {
  #suscripciones = new Map<string, SuscripcionPushDto>();
  async guardar(idUsuario: string, suscripcion: SuscripcionPushDto): Promise<void> {
    this.#suscripciones.set(`${idUsuario}:${suscripcion.endpoint}`, structuredClone(suscripcion));
  }
  async listar(idUsuario: string): Promise<SuscripcionPushDto[]> {
    return [...this.#suscripciones.entries()].filter(([clave]) => clave.startsWith(`${idUsuario}:`)).map(([, valor]) => structuredClone(valor));
  }
  async eliminar(endpoint: string): Promise<void> {
    for (const [clave, suscripcion] of this.#suscripciones) if (suscripcion.endpoint === endpoint) this.#suscripciones.delete(clave);
  }
}
