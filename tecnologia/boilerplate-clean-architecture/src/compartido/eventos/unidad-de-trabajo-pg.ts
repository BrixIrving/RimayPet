import type { Pool } from "pg";
import type { EventoDominio } from "./evento.ts";
import type { ContextoTx, UnidadDeTrabajo } from "./unidad-de-trabajo.ts";

/** Unidad de trabajo en PostgreSQL: ejecuta el trabajo y guarda los eventos de salida en la misma transacción. */
export class UnidadDeTrabajoPg implements UnidadDeTrabajo {
  #pool: Pool;
  constructor(pool: Pool) {
    this.#pool = pool;
  }

  async ejecutar<T>(trabajo: (tx: ContextoTx) => Promise<T> | T): Promise<T> {
    const cliente = await this.#pool.connect();
    const acciones: Array<() => void> = [];
    const eventos: EventoDominio[] = [];
    const tx: ContextoTx = {
      alConfirmar: (a) => {
        acciones.push(a);
      },
      publicar: (e) => {
        eventos.push(e);
      },
      consulta: async <R = Record<string, unknown>>(sql: string, params?: unknown[]) => {
        const res = await cliente.query(sql, params);
        return { rows: res.rows as R[] };
      },
    };

    try {
      await cliente.query("BEGIN");
      const resultado = await trabajo(tx);
      for (const e of eventos) {
        await cliente.query(
          `INSERT INTO compartido.bandeja_salida (id, tipo, datos, ocurrio_en, id_correlacion)
           VALUES ($1, $2, $3::jsonb, $4, $5)`,
          [e.id, e.tipo, JSON.stringify(e.datos), e.ocurrioEn, e.idCorrelacion],
        );
      }
      await cliente.query("COMMIT");
      acciones.forEach((a) => a());
      return resultado;
    } catch (err) {
      await cliente.query("ROLLBACK");
      throw err;
    } finally {
      cliente.release();
    }
  }
}
