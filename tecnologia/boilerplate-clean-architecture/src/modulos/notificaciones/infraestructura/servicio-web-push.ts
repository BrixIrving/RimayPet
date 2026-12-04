import { createRequire } from "node:module";
import type { ServicioPush } from "../aplicacion/casos-de-uso.ts";
import type { RepositorioSuscripcionesPush } from "../aplicacion/ports.ts";

const webpush = createRequire(import.meta.url)("web-push") as typeof import("web-push");

/** Adaptador Web Push; las claves VAPID se reciben desde el entorno de ejecución. */
export class ServicioWebPush implements ServicioPush {
  #suscripciones: RepositorioSuscripcionesPush;
  #vapid: { publica: string; privada: string; sujeto: string };
  constructor(suscripciones: RepositorioSuscripcionesPush, vapid: { publica: string; privada: string; sujeto: string }) {
    this.#suscripciones = suscripciones;
    this.#vapid = vapid;
  }
  async enviar(idUsuario: string, titulo: string, cuerpo: string): Promise<void> {
    const destinos = await this.#suscripciones.listar(idUsuario);
    for (const suscripcion of destinos) {
      try {
        await webpush.sendNotification(suscripcion, JSON.stringify({ title: titulo, body: cuerpo }), {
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
