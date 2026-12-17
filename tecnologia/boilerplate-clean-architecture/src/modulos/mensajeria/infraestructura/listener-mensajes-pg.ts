import type { Notification, Pool, PoolClient } from "pg";
import type { MensajeDto } from "../dominio/mensaje.ts";
import type { MensajeriaFachada } from "../index.ts";

interface NotificacionMensaje { idUsuario: string; mensaje: MensajeDto; }

export class ListenerMensajesPg {
  #pool: Pool;
  #mensajeria: Pick<MensajeriaFachada, "publicar">;
  #cliente?: PoolClient;
  constructor(pool: Pool, mensajeria: Pick<MensajeriaFachada, "publicar">) { this.#pool = pool; this.#mensajeria = mensajeria; }
  async iniciar(): Promise<void> {
    if (this.#cliente) return;
    const cliente = await this.#pool.connect();
    try {
      await cliente.query("LISTEN rimaypet_mensajes");
      cliente.on("notification", (notificacion: Notification) => {
        if (notificacion.channel !== "rimaypet_mensajes" || !notificacion.payload) return;
        const dato = JSON.parse(notificacion.payload) as NotificacionMensaje;
        if (typeof dato.idUsuario !== "string" || !dato.mensaje || typeof dato.mensaje.id !== "string") {
          throw new Error("La notificación de mensajería tiene un formato inválido.");
        }
        this.#mensajeria.publicar(dato.idUsuario, dato.mensaje);
      });
      cliente.on("error", () => { this.#cliente = undefined; cliente.release(true); });
      this.#cliente = cliente;
    } catch (error) {
      cliente.release(true);
      throw error;
    }
  }
  async cerrar(): Promise<void> {
    const cliente = this.#cliente;
    this.#cliente = undefined;
    if (!cliente) return;
    try { await cliente.query("UNLISTEN rimaypet_mensajes"); } finally { cliente.release(); }
  }
}
