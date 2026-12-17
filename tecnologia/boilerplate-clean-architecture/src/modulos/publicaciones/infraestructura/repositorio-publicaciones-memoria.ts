import type { RepositorioPublicaciones, PaginaFeed } from "../aplicacion/ports.ts";
import type { CursorFeed, Publicacion } from "../dominio/publicacion.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

/** Repositorio en memoria para pruebas de aplicación y ejecución local sin PostgreSQL. */
export class RepositorioPublicacionesMemoria implements RepositorioPublicaciones {
  #publicaciones: Publicacion[] = []; #seguimientos = new Set<string>();
  async guardar(p: Publicacion, tx: ContextoTx): Promise<void> { tx.alConfirmar(() => { this.#publicaciones.push(p); }); }
  async seguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void> { tx.alConfirmar(() => { this.#seguimientos.add(`${idSeguidor}:${idMascota}`); }); }
  async dejarDeSeguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void> { tx.alConfirmar(() => { this.#seguimientos.delete(`${idSeguidor}:${idMascota}`); }); }
  async seguimientosDe(idSeguidor: string): Promise<string[]> {
    return [...this.#seguimientos]
      .filter((seguimiento) => seguimiento.startsWith(`${idSeguidor}:`))
      .map((seguimiento) => seguimiento.slice(idSeguidor.length + 1));
  }
  async feed(idSeguidor: string, cursor: CursorFeed | null, limite: number): Promise<PaginaFeed> {
    const seguidas = new Set([...this.#seguimientos].filter((s) => s.startsWith(`${idSeguidor}:`)).map((s) => s.slice(idSeguidor.length + 1)));
    const pagina = this.#publicaciones.filter((p) => seguidas.has(p.idMascota) && (!cursor || p.creadoEn < cursor.creadoEn || (p.creadoEn === cursor.creadoEn && p.id < cursor.id)))
      .sort((a, b) => b.creadoEn > a.creadoEn ? 1 : b.creadoEn < a.creadoEn ? -1 : b.id > a.id ? 1 : b.id < a.id ? -1 : 0).slice(0, limite + 1);
    const hayMas = pagina.length > limite; const recortada = pagina.slice(0, limite);
    const ultimo = recortada.at(-1);
    return {
      publicaciones: recortada.map((p) => ({ id: p.id, idMascota: p.idMascota, idAutor: p.idAutor, texto: p.texto, medios: [...p.medios], creadoEn: p.creadoEn })),
      siguienteCursor: hayMas && ultimo ? Buffer.from(JSON.stringify({ creadoEn: ultimo.creadoEn, id: ultimo.id })).toString("base64url") : null,
    };
  }
}
