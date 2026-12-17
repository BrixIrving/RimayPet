import type { PerfilesFachada } from "../../perfiles/index.ts";
import { crearEvento } from "../../../compartido/eventos/evento.ts";
import type { UnidadDeTrabajo } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { Conversacion, Mensaje, decodificarCursorMensajes } from "../dominio/mensaje.ts";
import type { NotificadorMensajes, RepositorioMensajeria } from "./ports.ts";

export class IniciarConversacion {
  #repo: RepositorioMensajeria;
  #perfiles: PerfilesFachada;
  #uow: UnidadDeTrabajo;
  #ahora: () => string;
  #generarId: () => string;
  constructor(repo: RepositorioMensajeria, perfiles: PerfilesFachada, uow: UnidadDeTrabajo, ahora: () => string, generarId: () => string) {
    this.#repo = repo; this.#perfiles = perfiles; this.#uow = uow; this.#ahora = ahora; this.#generarId = generarId;
  }
  async ejecutar(idUsuario: string, idDestinatario: string): Promise<{ id: string }> {
    if (idUsuario === idDestinatario) throw new Error("No puedes iniciar una conversación contigo mismo.");
    if (!await this.#perfiles.obtenerPerfil(idDestinatario)) throw new Error("El usuario destinatario no existe.");
    const ahora = this.#ahora();
    const nueva = Conversacion.crear(idUsuario, idDestinatario, ahora, this.#generarId());
    const conversacion = await this.#uow.ejecutar((tx) => this.#repo.crearOEncontrar(nueva, tx));
    return { id: conversacion.id };
  }
}

export class ListarConversaciones {
  #repo: RepositorioMensajeria;
  #perfiles: PerfilesFachada;
  constructor(repo: RepositorioMensajeria, perfiles: PerfilesFachada) { this.#repo = repo; this.#perfiles = perfiles; }
  async ejecutar(idUsuario: string) {
    const lista = await this.#repo.listarConversaciones(idUsuario);
    return Promise.all(lista.map(async ({ conversacion, participanteId, ultimoMensaje }) => {
      const perfil = await this.#perfiles.obtenerPerfil(participanteId);
      return {
        id: conversacion.id,
        participanteId,
        nombreParticipante: perfil?.nombre ?? "Cuenta RimayPet",
        fotoParticipanteUrl: perfil?.fotoUrl ?? null,
        ultimoMensaje,
        actualizadoEn: conversacion.actualizadoEn,
      };
    }));
  }
}

export class ListarMensajes {
  #repo: RepositorioMensajeria;
  constructor(repo: RepositorioMensajeria) { this.#repo = repo; }
  async ejecutar(idUsuario: string, idConversacion: string, cursor: string | undefined, limite: number) {
    const participantes = await this.#repo.buscarParticipantes(idConversacion);
    if (!participantes) throw new Error("La conversación no existe.");
    if (![participantes.participanteA, participantes.participanteB].includes(idUsuario))
      throw new Error("No participas en esta conversación.");
    return this.#repo.listarMensajes(idConversacion, cursor ? decodificarCursorMensajes(cursor) : null, limite);
  }
}

export class EnviarMensaje {
  #repo: RepositorioMensajeria;
  #uow: UnidadDeTrabajo;
  #notificador: NotificadorMensajes;
  #ahora: () => string;
  #generarId: () => string;
  constructor(repo: RepositorioMensajeria, uow: UnidadDeTrabajo, notificador: NotificadorMensajes, ahora: () => string, generarId: () => string) {
    this.#repo = repo; this.#uow = uow; this.#notificador = notificador; this.#ahora = ahora; this.#generarId = generarId;
  }
  async ejecutar(idUsuario: string, idConversacion: string, contenido: string) {
    const participantes = await this.#repo.buscarParticipantes(idConversacion);
    if (!participantes) throw new Error("La conversación no existe.");
    if (![participantes.participanteA, participantes.participanteB].includes(idUsuario))
      throw new Error("No participas en esta conversación.");
    const idDestinatario = participantes.participanteA === idUsuario ? participantes.participanteB : participantes.participanteA;
    const mensaje = Mensaje.crear({
      id: this.#generarId(),
      idConversacion,
      idRemitente: idUsuario,
      contenido,
      creadoEn: this.#ahora(),
    });
    await this.#uow.ejecutar(async (tx) => {
      await this.#repo.guardarMensaje(mensaje, tx);
      tx.publicar(crearEvento("MensajeEnviado", {
        idConversacion,
        idMensaje: mensaje.id,
        idRemitente: idUsuario,
        idDestinatario,
      }, this.#generarId(), this.#ahora()));
      await this.#notificador.notificar(tx, idDestinatario, mensaje.dto());
    });
    return mensaje.dto();
  }
}
