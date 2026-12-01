import type { Pool } from "pg";
import type { BandejaDeSalida, RegistroBandeja } from "./bandeja.ts";
import type { EventoDominio } from "./evento.ts";

interface FilaBandeja {
  id: string;
  tipo: string;
  datos: unknown;
  ocurrio_en: Date | string;
  id_correlacion: string;
  estado: "pendiente" | "procesado" | "fallido";
  intentos: number;
  ultimo_error: string | null;
}

function mapearFila(f: FilaBandeja): RegistroBandeja {
  return {
    evento: {
      id: f.id,
      tipo: f.tipo,
      datos: f.datos as Record<string, unknown>,
      ocurrioEn: f.ocurrio_en instanceof Date ? f.ocurrio_en.toISOString() : f.ocurrio_en,
      idCorrelacion: f.id_correlacion,
    },
    estado: f.estado,
    intentos: f.intentos,
    ultimoError: f.ultimo_error ?? undefined,
  };
}

/** Adaptador de bandeja de salida en PostgreSQL (tabla compartido.bandeja_salida). */
export class BandejaPg implements BandejaDeSalida {
  #pool: Pool;
  constructor(pool: Pool) {
    this.#pool = pool;
  }

  async agregar(evento: EventoDominio): Promise<void> {
    await this.#pool.query(
      `INSERT INTO compartido.bandeja_salida (id, tipo, datos, ocurrio_en, id_correlacion)
       VALUES ($1, $2, $3::jsonb, $4, $5)`,
      [evento.id, evento.tipo, JSON.stringify(evento.datos), evento.ocurrioEn, evento.idCorrelacion],
    );
  }

  async pendientes(limite: number): Promise<RegistroBandeja[]> {
    const res = await this.#pool.query<FilaBandeja>(
      `SELECT id, tipo, datos, ocurrio_en, id_correlacion, estado, intentos, ultimo_error
       FROM compartido.bandeja_salida
       WHERE estado = 'pendiente'
       ORDER BY creado_en ASC
       LIMIT $1`,
      [limite],
    );
    return res.rows.map(mapearFila);
  }

  async marcarProcesado(id: string): Promise<void> {
    await this.#pool.query(
      `UPDATE compartido.bandeja_salida
       SET estado = 'procesado', procesado_en = NOW()
       WHERE id = $1`,
      [id],
    );
  }

  async registrarFallo(id: string, error: string, maxIntentos: number): Promise<void> {
    await this.#pool.query(
      `UPDATE compartido.bandeja_salida
       SET intentos = intentos + 1,
           ultimo_error = $2,
           estado = CASE WHEN intentos + 1 >= $3 THEN 'fallido' ELSE 'pendiente' END
       WHERE id = $1`,
      [id, error, maxIntentos],
    );
  }

  async fallidos(): Promise<RegistroBandeja[]> {
    const res = await this.#pool.query<FilaBandeja>(
      `SELECT id, tipo, datos, ocurrio_en, id_correlacion, estado, intentos, ultimo_error
       FROM compartido.bandeja_salida
       WHERE estado = 'fallido'
       ORDER BY creado_en ASC`,
    );
    return res.rows.map(mapearFila);
  }
}
