import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import type { Conversacion, CursorMensajes, Mensaje } from "../dominio/mensaje.ts";
import { codificarCursorMensajes } from "../dominio/mensaje.ts";
import type { ConversacionConUltimoMensaje, RepositorioMensajeria } from "../aplicacion/ports.ts";

export class RepositorioMensajeriaMemoria implements RepositorioMensajeria {
  #conversaciones = new Map<string, Conversacion>();
  #mensajes: Mensaje[] = [];
  async crearOEncontrar(conversacion: Conversacion, tx: ContextoTx): Promise<Conversacion> {
    const existente = [...this.#conversaciones.values()].find((c) =>
      c.participanteA === conversacion.participanteA && c.participanteB === conversacion.participanteB);
    if (existente) return existente;
    tx.alConfirmar(() => this.#conversaciones.set(conversacion.id, conversacion));
    return conversacion;
  }
  async buscarParticipantes(idConversacion: string) {
    const conversacion = this.#conversaciones.get(idConversacion);
    return conversacion ? { participanteA: conversacion.participanteA, participanteB: conversacion.participanteB } : null;
  }
  async listarConversaciones(idUsuario: string): Promise<ConversacionConUltimoMensaje[]> {
    return [...this.#conversaciones.values()]
      .filter((conversacion) => conversacion.participanteA === idUsuario || conversacion.participanteB === idUsuario)
      .map((conversacion) => {
        const ultimo = this.#mensajes.filter((mensaje) => mensaje.idConversacion === conversacion.id).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))[0];
        const participanteId = conversacion.participanteA === idUsuario ? conversacion.participanteB : conversacion.participanteA;
        return { conversacion, participanteId, ultimoMensaje: ultimo?.dto() ?? null };
      })
      .sort((a, b) => (b.ultimoMensaje?.creadoEn ?? b.conversacion.creadoEn).localeCompare(a.ultimoMensaje?.creadoEn ?? a.conversacion.creadoEn));
  }
  async guardarMensaje(mensaje: Mensaje, tx: ContextoTx): Promise<void> {
    tx.alConfirmar(() => {
      this.#mensajes.push(mensaje);
      const conversacion = this.#conversaciones.get(mensaje.idConversacion);
      if (conversacion) this.#conversaciones.set(conversacion.id, conversacion.conActualizacion(mensaje.creadoEn));
    });
  }
  async listarMensajes(idConversacion: string, cursor: CursorMensajes | null, limite: number) {
    const ordenados = this.#mensajes
      .filter((mensaje) => mensaje.idConversacion === idConversacion && (!cursor ||
        mensaje.creadoEn < cursor.creadoEn || (mensaje.creadoEn === cursor.creadoEn && mensaje.id < cursor.id)))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id));
    const pagina = ordenados.slice(0, limite + 1);
    const hayMas = pagina.length > limite;
    const mensajes = pagina.slice(0, limite).map((mensaje) => mensaje.dto());
    const ultimo = mensajes.at(-1);
    return {
      mensajes,
      siguienteCursor: hayMas && ultimo ? codificarCursorMensajes({ creadoEn: ultimo.creadoEn, id: ultimo.id }) : null,
    };
  }
}
