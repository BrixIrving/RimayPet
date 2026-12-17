import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import type { MensajeDto } from "../dominio/mensaje.ts";
import type { NotificadorMensajes } from "../aplicacion/ports.ts";

export class NotificadorMensajesPg implements NotificadorMensajes {
  async notificar(tx: ContextoTx, idUsuario: string, mensaje: MensajeDto): Promise<void> {
    if (!tx.consulta) throw new Error("NotificadorMensajesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta("SELECT pg_notify('rimaypet_mensajes', $1)", [JSON.stringify({ idUsuario, mensaje })]);
  }
}
