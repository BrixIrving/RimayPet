import type { NotificadorCacheEstado } from "../aplicacion/ports.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

/** Publica la invalidación cuando se confirme la transacción del cambio de estado. */
export class NotificadorCacheEstadoPg implements NotificadorCacheEstado {
  async notificar(tx: ContextoTx, idReporte: string): Promise<void> {
    if (!tx.consulta) throw new Error("NotificadorCacheEstadoPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta("SELECT pg_notify($1, $2)", ["rimaypet_alertas", idReporte]);
  }
}
