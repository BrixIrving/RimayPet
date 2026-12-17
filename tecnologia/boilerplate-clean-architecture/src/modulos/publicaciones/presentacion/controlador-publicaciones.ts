import { z } from "zod";
import type { PublicarEnPerfil, CambiarSeguimiento, ConsultarFeed, CrearUrlSubida } from "../aplicacion/casos-de-uso.ts";

const medios = z.array(z.string().url().max(2048)).max(10).default([]);
const tiposMedios = ["image/jpeg", "image/png", "image/webp"] as const;

export class ControladorPublicaciones {
  #publicar: PublicarEnPerfil; #seguimiento: CambiarSeguimiento; #feed: ConsultarFeed; #subida: CrearUrlSubida;
  constructor(publicar: PublicarEnPerfil, seguimiento: CambiarSeguimiento, feed: ConsultarFeed, subida: CrearUrlSubida) {
    this.#publicar = publicar; this.#seguimiento = seguimiento; this.#feed = feed; this.#subida = subida;
  }
  async postPublicacion(idAutor: string, cuerpo: unknown) {
    const s = z.object({ idMascota: z.string().min(1), texto: z.string().max(5000).default(""), medios }).strict().safeParse(cuerpo);
    if (!s.success || (!s.data.texto.trim() && s.data.medios.length === 0)) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Incluye texto o medios válidos para la publicación." } };
    try { return { estado: 201, cuerpo: await this.#publicar.ejecutar({ idAutor, ...s.data }) }; }
    catch (error) { return this.#error(error); }
  }
  async postSeguir(idSeguidor: string, idMascota: string) {
    try { await this.#seguimiento.seguir(idSeguidor, idMascota); return { estado: 204 }; }
    catch (error) { return this.#error(error); }
  }
  async deleteSeguir(idSeguidor: string, idMascota: string) {
    await this.#seguimiento.dejar(idSeguidor, idMascota);
    return { estado: 204 };
  }
  async getSeguimientos(idSeguidor: string) {
    return { estado: 200, cuerpo: { idMascotas: await this.#seguimiento.listar(idSeguidor) } };
  }
  async getFeed(idSeguidor: string, cursor: unknown, limite: unknown) {
    if (cursor !== undefined && (typeof cursor !== "string" || cursor.length > 512)) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "El cursor no es válido." } };
    const n = limite === undefined ? 20 : Number(limite);
    if (!Number.isInteger(n) || n < 1 || n > 50) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "El límite debe estar entre 1 y 50." } };
    try { return { estado: 200, cuerpo: await this.#feed.ejecutar(idSeguidor, cursor as string | undefined, n) }; }
    catch (error) { return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: error instanceof Error ? error.message : "El cursor no es válido." } }; }
  }
  async postUrlSubida(cuerpo: unknown) {
    const s = z.object({ tipo: z.enum(tiposMedios), tamanio: z.number().int().min(1).max(10 * 1024 * 1024) }).strict().safeParse(cuerpo);
    if (!s.success) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Tipo o tamaño de medio no permitido." } };
    return { estado: 200, cuerpo: await this.#subida.ejecutar(s.data.tipo, s.data.tamanio) };
  }
  #error(error: unknown) {
    if (error instanceof Error && /no pertenece/.test(error.message)) return { estado: 403, cuerpo: { type: "about:blank", title: "No permitido", status: 403, detail: error.message } };
    if (error instanceof Error && /no existe/.test(error.message)) return { estado: 404, cuerpo: { type: "about:blank", title: "No encontrado", status: 404, detail: error.message } };
    return { estado: 500, cuerpo: { type: "about:blank", title: "Error interno", status: 500, detail: "Ocurrió un error inesperado." } };
  }
}
