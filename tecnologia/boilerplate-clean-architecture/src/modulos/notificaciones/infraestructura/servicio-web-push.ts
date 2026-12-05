import { createRequire } from "node:module";
import type { ServicioPush } from "../aplicacion/casos-de-uso.ts";
import type { RepositorioSuscripcionesPush, SuscripcionPushDto } from "../aplicacion/ports.ts";

const webpush = createRequire(import.meta.url)("web-push") as typeof import("web-push");

export interface ClienteWebPush {
  sendNotification(
    suscripcion: SuscripcionPushDto,
    payload: string,
    opciones: { vapidDetails: { subject: string; publicKey: string; privateKey: string } },
  ): Promise<unknown>;
}

const clienteWebPushReal: ClienteWebPush = {
  sendNotification: (suscripcion, payload, opciones) => webpush.sendNotification(suscripcion, payload, opciones),
};

/** Adaptador Web Push; las claves VAPID se reciben desde el entorno de ejecución. */
export class ServicioWebPush implements ServicioPush {
  #suscripciones: RepositorioSuscripcionesPush;
  #vapid: { publica: string; privada: string; sujeto: string };
  #cliente: ClienteWebPush;
  constructor(suscripciones: RepositorioSuscripcionesPush, vapid: { publica: string; privada: string; sujeto: string }, cliente: ClienteWebPush = clienteWebPushReal) {
    this.#suscripciones = suscripciones;
    this.#vapid = vapid;
    this.#cliente = cliente;
  }
  async enviar(idUsuario: string, titulo: string, cuerpo: string): Promise<void> {
    const destinos = await this.#suscripciones.listar(idUsuario);
    for (const suscripcion of destinos) {
      try {
        await this.#cliente.sendNotification(suscripcion, JSON.stringify({ title: titulo, body: cuerpo }), {
          vapidDetails: { subject: this.#vapid.sujeto, publicKey: this.#vapid.publica, privateKey: this.#vapid.privada },
        });
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) await this.#suscripciones.eliminar(suscripcion.endpoint);
        else throw error;
      }
    }
  }
}
