import type { Pool } from "pg";
import type { RepositorioPublicaciones, PaginaFeed } from "../aplicacion/ports.ts";
import type { CursorFeed } from "../dominio/publicacion.ts";
import { Publicacion, codificarCursor } from "../dominio/publicacion.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

interface Fila { id: string; id_mascota: string; id_autor: string; texto: string; medios: string[]; creado_en: Date | string; }
function dto(f: Fila) { return { id: f.id, idMascota: f.id_mascota, idAutor: f.id_autor, texto: f.texto, medios: f.medios, creadoEn: f.creado_en instanceof Date ? f.creado_en.toISOString() : f.creado_en }; }

/** Repositorio PostgreSQL del esquema publicaciones; usa exclusivamente consultas parametrizadas. */
export class RepositorioPublicacionesPg implements RepositorioPublicaciones {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  async guardar(p: Publicacion, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioPublicacionesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(
      `INSERT INTO publicaciones.publicaciones (id, id_mascota, id_autor, texto, medios, creado_en)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [p.id, p.idMascota, p.idAutor, p.texto, JSON.stringify(p.medios), p.creadoEn],
    );
  }
  async seguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioPublicacionesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta("INSERT INTO publicaciones.seguimientos (id_seguidor, id_mascota) VALUES ($1, $2) ON CONFLICT DO NOTHING", [idSeguidor, idMascota]);
  }
  async dejarDeSeguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioPublicacionesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta("DELETE FROM publicaciones.seguimientos WHERE id_seguidor = $1 AND id_mascota = $2", [idSeguidor, idMascota]);
  }
  async seguimientosDe(idSeguidor: string): Promise<string[]> {
    const r = await this.#pool.query<{ id_mascota: string }>(
      "SELECT id_mascota FROM publicaciones.seguimientos WHERE id_seguidor = $1 ORDER BY creado_en DESC",
      [idSeguidor],
    );
    return r.rows.map((f) => f.id_mascota);
  }
  async feed(idSeguidor: string, cursor: CursorFeed | null, limite: number): Promise<PaginaFeed> {
    const filas = await this.#pool.query<Fila>(
      `SELECT p.id, p.id_mascota, p.id_autor, p.texto, p.medios, p.creado_en
       FROM publicaciones.publicaciones p
       INNER JOIN publicaciones.seguimientos s ON s.id_mascota = p.id_mascota
       WHERE s.id_seguidor = $1
         AND ($2::timestamptz IS NULL OR (p.creado_en, p.id) < ($2::timestamptz, $3::text))
       ORDER BY p.creado_en DESC, p.id DESC
       LIMIT $4`,
      [idSeguidor, cursor?.creadoEn ?? null, cursor?.id ?? null, limite + 1],
    );
    const hayMas = filas.rows.length > limite;
    const pagina = filas.rows.slice(0, limite).map(dto);
    const ultimo = pagina.at(-1);
    return { publicaciones: pagina, siguienteCursor: hayMas && ultimo ? codificarCursor({ creadoEn: ultimo.creadoEn, id: ultimo.id }) : null };
  }
}
