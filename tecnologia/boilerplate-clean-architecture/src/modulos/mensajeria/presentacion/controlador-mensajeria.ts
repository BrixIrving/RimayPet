import { z } from "zod";
import { EnviarMensaje, IniciarConversacion, ListarConversaciones, ListarMensajes } from "../aplicacion/casos-de-uso.ts";

export interface RespuestaMensajeria { estado: number; cuerpo?: unknown; }

export class ControladorMensajeria {
  #iniciar: IniciarConversacion;
  #conversaciones: ListarConversaciones;
  #mensajes: ListarMensajes;
  #enviar: EnviarMensaje;
  constructor(iniciar: IniciarConversacion, conversaciones: ListarConversaciones, mensajes: ListarMensajes, enviar: EnviarMensaje) {
    this.#iniciar = iniciar; this.#conversaciones = conversaciones; this.#mensajes = mensajes; this.#enviar = enviar;
  }
  async postConversacion(idUsuario: string, cuerpo: unknown): Promise<RespuestaMensajeria> {
    const datos = z.object({ idDestinatario: z.string().min(1) }).strict().safeParse(cuerpo);
    if (!datos.success) return this.#problema(422, "Datos no válidos", "Indica el dueño con quien quieres conversar.");
    try { return { estado: 200, cuerpo: await this.#iniciar.ejecutar(idUsuario, datos.data.idDestinatario) }; }
    catch (error) { return this.#error(error); }
  }
  async getConversaciones(idUsuario: string): Promise<RespuestaMensajeria> {
    return { estado: 200, cuerpo: { conversaciones: await this.#conversaciones.ejecutar(idUsuario) } };
  }
  async getMensajes(idUsuario: string, idConversacion: string, cursor: unknown, limite: unknown): Promise<RespuestaMensajeria> {
    if (cursor !== undefined && (typeof cursor !== "string" || cursor.length > 512)) return this.#problema(422, "Datos no válidos", "El cursor no es válido.");
    const n = limite === undefined ? 30 : Number(limite);
    if (!Number.isInteger(n) || n < 1 || n > 50) return this.#problema(422, "Datos no válidos", "El límite debe estar entre 1 y 50.");
    try { return { estado: 200, cuerpo: await this.#mensajes.ejecutar(idUsuario, idConversacion, cursor as string | undefined, n) }; }
    catch (error) { return this.#error(error); }
  }
  async postMensaje(idUsuario: string, idConversacion: string, cuerpo: unknown): Promise<RespuestaMensajeria> {
    const datos = z.object({ contenido: z.string().min(1).max(2000) }).strict().safeParse(cuerpo);
    if (!datos.success || !datos.data.contenido.trim()) return this.#problema(422, "Datos no válidos", "El mensaje debe tener entre 1 y 2000 caracteres.");
    try { return { estado: 201, cuerpo: await this.#enviar.ejecutar(idUsuario, idConversacion, datos.data.contenido) }; }
    catch (error) { return this.#error(error); }
  }
  #problema(status: number, title: string, detail: string): RespuestaMensajeria {
    return { estado: status, cuerpo: { type: "about:blank", title, status, detail } };
  }
  #error(error: unknown): RespuestaMensajeria {
    const detalle = error instanceof Error ? error.message : "La conversación no pudo procesarse.";
    if (/no participas/i.test(detalle)) return this.#problema(403, "No permitido", detalle);
    if (/no existe/i.test(detalle)) return this.#problema(404, "No encontrado", detalle);
    if (/no puedes iniciar|mensaje debe tener/i.test(detalle)) return this.#problema(422, "Datos no válidos", detalle);
    return this.#problema(500, "Error interno", "Ocurrió un error inesperado.");
  }
}
