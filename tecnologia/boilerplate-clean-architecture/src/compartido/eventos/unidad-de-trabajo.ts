import type { EventoDominio } from "./evento.ts";
import type { BandejaDeSalida } from "./bandeja.ts";

/** Contexto de una transacción: los cambios y los eventos se confirman juntos o no se confirman. */
export interface ContextoTx {
  alConfirmar(accion: () => void): void;
  publicar(evento: EventoDominio): void;
  /** Ejecuta una consulta SQL parametrizada dentro de la transacción activa (adaptador PostgreSQL). */
  consulta?: <R = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<{ rows: R[] }>;
}
export interface UnidadDeTrabajo {
  ejecutar<T>(trabajo: (tx: ContextoTx) => Promise<T> | T): Promise<T>;
}
/** Adaptador en memoria. El de producción abre una transacción de PostgreSQL (BEGIN y COMMIT). */
export class UnidadDeTrabajoMemoria implements UnidadDeTrabajo {
  #bandeja: BandejaDeSalida;
  constructor(bandeja: BandejaDeSalida) {
    this.#bandeja = bandeja;
  }
  async ejecutar<T>(trabajo: (tx: ContextoTx) => Promise<T> | T): Promise<T> {
    const acciones: Array<() => void> = [];
    const eventos: EventoDominio[] = [];
    const tx: ContextoTx = {
      alConfirmar: (a) => { acciones.push(a); },
      publicar: (e) => { eventos.push(e); },
    };
    const resultado = await trabajo(tx);
    acciones.forEach((a) => a());
    for (const e of eventos) await this.#bandeja.agregar(e);
    return resultado;
  }
}
