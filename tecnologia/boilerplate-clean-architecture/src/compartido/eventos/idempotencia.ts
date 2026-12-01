/** Registro de eventos ya procesados por cada consumidor (consumidor idempotente). */
export interface RegistroProcesados {
  yaProcesado(consumidor: string, idEvento: string): Promise<boolean> | boolean;
  marcar(consumidor: string, idEvento: string): Promise<void> | void;
}
export class RegistroProcesadosMemoria implements RegistroProcesados {
  #vistos = new Set<string>();
  yaProcesado(consumidor: string, idEvento: string): boolean {
    return this.#vistos.has(`${consumidor}:${idEvento}`);
  }
  marcar(consumidor: string, idEvento: string): void {
    this.#vistos.add(`${consumidor}:${idEvento}`);
  }
}
