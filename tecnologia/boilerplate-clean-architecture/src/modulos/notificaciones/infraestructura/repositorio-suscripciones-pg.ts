import type { Pool } from "pg";
import type { RepositorioSuscripcionesPush, SuscripcionPushDto } from "../aplicacion/ports.ts";

/** Repositorio del esquema notificaciones; todas las consultas están parametrizadas. */
export class RepositorioSuscripcionesPushPg implements RepositorioSuscripcionesPush {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  async guardar(idUsuario: string, suscripcion: SuscripcionPushDto): Promise<void> {
    await this.#pool.query(
      `INSERT INTO notificaciones.suscripciones_push (id_usuario, endpoint, claves)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (endpoint) DO UPDATE
       SET id_usuario = EXCLUDED.id_usuario, claves = EXCLUDED.claves, actualizada_en = NOW()`,
      [idUsuario, suscripcion.endpoint, JSON.stringify(suscripcion.keys)],
    );
  }
  async listar(idUsuario: string): Promise<SuscripcionPushDto[]> {
    const resultado = await this.#pool.query<{ endpoint: string; claves: SuscripcionPushDto["keys"] }>(
      "SELECT endpoint, claves FROM notificaciones.suscripciones_push WHERE id_usuario = $1",
      [idUsuario],
    );
    return resultado.rows.map((fila) => ({ endpoint: fila.endpoint, keys: fila.claves }));
  }
  async eliminar(endpoint: string): Promise<void> {
    await this.#pool.query("DELETE FROM notificaciones.suscripciones_push WHERE endpoint = $1", [endpoint]);
  }
}
