import type { Conversacion, CursorMensajes, Mensaje, MensajeDto } from "../dominio/mensaje.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export interface ConversacionConUltimoMensaje {
  conversacion: Conversacion;
  participanteId: string;
  ultimoMensaje: MensajeDto | null;
}

export interface RepositorioMensajeria {
  crearOEncontrar(conversacion: Conversacion, tx: ContextoTx): Promise<Conversacion>;
  buscarParticipantes(idConversacion: string): Promise<{ participanteA: string; participanteB: string } | null>;
  listarConversaciones(idUsuario: string): Promise<ConversacionConUltimoMensaje[]>;
  guardarMensaje(mensaje: Mensaje, tx: ContextoTx): Promise<void>;
  listarMensajes(idConversacion: string, cursor: CursorMensajes | null, limite: number): Promise<{ mensajes: MensajeDto[]; siguienteCursor: string | null }>;
}

export interface NotificadorMensajes {
  notificar(tx: ContextoTx, idUsuario: string, mensaje: MensajeDto): Promise<void> | void;
}
