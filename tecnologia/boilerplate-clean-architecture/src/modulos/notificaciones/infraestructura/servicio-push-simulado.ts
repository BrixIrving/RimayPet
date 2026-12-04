import type { ServicioPush } from "../aplicacion/casos-de-uso.ts";

/** Adaptador de ejemplo. El real usa Web Push con claves VAPID, reintentos e interruptor de circuito. */
export class ServicioPushSimulado implements ServicioPush {
  readonly enviados: Array<{ idUsuario: string; titulo: string; cuerpo: string }> = [];
  falloSimulado: boolean;
  constructor(falloSimulado = false) { this.falloSimulado = falloSimulado; }
  async enviar(idUsuario: string, titulo: string, cuerpo: string): Promise<void> {
    if (this.falloSimulado) throw new Error("Servicio push no disponible");
    this.enviados.push({ idUsuario, titulo, cuerpo });
  }
}
