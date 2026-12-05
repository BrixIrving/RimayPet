import type { Pool, PoolClient, Notification } from "pg";

/** Una conexión LISTEN dedicada entrega invalidaciones a la caché local de cada réplica. */
export class ListenerCachePostgres {
  #pool: Pool; #cliente?: PoolClient; #feed: () => void; #alertas: (id: string) => void;
  constructor(pool: Pool, invalidarFeed: () => void, invalidarEstadoAlerta: (id: string) => void) {
    this.#pool = pool; this.#feed = invalidarFeed; this.#alertas = invalidarEstadoAlerta;
  }
  async iniciar(): Promise<void> {
    if (this.#cliente) return;
    const cliente = await this.#pool.connect();
    try {
      await cliente.query("LISTEN rimaypet_publicaciones");
      await cliente.query("LISTEN rimaypet_alertas");
      cliente.on("notification", (notificacion: Notification) => {
        if (notificacion.channel === "rimaypet_publicaciones") this.#feed();
        else if (notificacion.channel === "rimaypet_alertas" && notificacion.payload) this.#alertas(notificacion.payload);
      });
      // Un fallo de la conexión dedicada debe recuperarse desde la instancia de la aplicación, no terminar el proceso.
      cliente.on("error", () => { this.#cliente = undefined; cliente.release(true); });
      this.#cliente = cliente;
    } catch (error) { cliente.release(true); throw error; }
  }
  async cerrar(): Promise<void> {
    const cliente = this.#cliente;
    this.#cliente = undefined;
    if (!cliente) return;
    try { await cliente.query("UNLISTEN *"); } finally { cliente.release(); }
  }
}
