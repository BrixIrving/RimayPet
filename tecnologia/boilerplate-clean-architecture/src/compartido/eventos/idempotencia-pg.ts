import type { Pool } from "pg";
import type { RegistroProcesados } from "./idempotencia.ts";

/** Registro de eventos procesados en PostgreSQL (tabla compartido.eventos_procesados). */
export class RegistroProcesadosPg implements RegistroProcesados {
  #pool: Pool;
  constructor(pool: Pool) {
    this.#pool = pool;
  }

  async yaProcesado(consumidor: string, idEvento: string): Promise<boolean> {
    const res = await this.#pool.query(
      `SELECT 1 FROM compartido.eventos_procesados WHERE consumidor = $1 AND id_evento = $2`,
      [consumidor, idEvento],
    );
    return res.rowCount !== null && res.rowCount > 0;
  }

  async marcar(consumidor: string, idEvento: string): Promise<void> {
    await this.#pool.query(
      `INSERT INTO compartido.eventos_procesados (consumidor, id_evento)
       VALUES ($1, $2)
       ON CONFLICT (consumidor, id_evento) DO NOTHING`,
      [consumidor, idEvento],
    );
  }
}
