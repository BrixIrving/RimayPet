import type { NotificadorCacheFeed } from "../aplicacion/ports.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

/** Publica invalidación transaccional para las otras réplicas. */
export class NotificadorCacheFeedPg implements NotificadorCacheFeed {
  async notificar(tx: ContextoTx, idMascota: string): Promise<void> {
    if (!tx.consulta) throw new Error("NotificadorCacheFeedPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta("SELECT pg_notify($1, $2)", ["rimaypet_publicaciones", idMascota]);
  }
}
