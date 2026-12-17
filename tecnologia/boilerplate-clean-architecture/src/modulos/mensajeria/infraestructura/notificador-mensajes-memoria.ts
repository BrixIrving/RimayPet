import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import type { MensajeDto } from "../dominio/mensaje.ts";
import type { NotificadorMensajes } from "../aplicacion/ports.ts";
import type { RegistroConexionesMensajeria } from "./registro-conexiones.ts";

export class NotificadorMensajesMemoria implements NotificadorMensajes {
  #conexiones: RegistroConexionesMensajeria;
  constructor(conexiones: RegistroConexionesMensajeria) { this.#conexiones = conexiones; }
  notificar(tx: ContextoTx, idUsuario: string, mensaje: MensajeDto): void {
    tx.alConfirmar(() => this.#conexiones.publicar(idUsuario, mensaje));
  }
}
