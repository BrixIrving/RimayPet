import type { EventoDominio } from "./evento.ts";
import type { BandejaDeSalida } from "./bandeja.ts";

export type Suscriptor = (evento: EventoDominio) => Promise<void> | void;

/** Lee los eventos pendientes de la bandeja y los entrega a los suscriptores (al menos una vez). */
export class Despachador {
  #bandeja: BandejaDeSalida;
  #maxIntentos: number;
  #suscriptores = new Map<string, Suscriptor[]>();
  constructor(bandeja: BandejaDeSalida, maxIntentos = 5) {
    this.#bandeja = bandeja;
    this.#maxIntentos = maxIntentos;
  }
  suscribir(tipo: string, suscriptor: Suscriptor): void {
    const lista = this.#suscriptores.get(tipo) ?? [];
    lista.push(suscriptor);
    this.#suscriptores.set(tipo, lista);
  }
  async despacharPendientes(limite = 50): Promise<number> {
    if (this.#bandeja.despacharConBloqueo) {
      return this.#bandeja.despacharConBloqueo(limite, async (registro) => {
        for (const suscriptor of this.#suscriptores.get(registro.evento.tipo) ?? []) await suscriptor(registro.evento);
      }, this.#maxIntentos);
    }
    let entregados = 0;
    const registros = await this.#bandeja.pendientes(limite);
    for (const registro of registros) {
      try {
        for (const s of this.#suscriptores.get(registro.evento.tipo) ?? []) await s(registro.evento);
        await this.#bandeja.marcarProcesado(registro.evento.id);
        entregados += 1;
      } catch (e) {
        await this.#bandeja.registrarFallo(registro.evento.id, e instanceof Error ? e.message : String(e), this.#maxIntentos);
      }
    }
    return entregados;
  }
}
