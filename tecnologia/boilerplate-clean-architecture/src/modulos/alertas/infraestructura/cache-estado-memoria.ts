import type { CacheEstado } from "../aplicacion/ports.ts";

interface Entrada { valor: { id: string; nombreMascota: string; estado: string }; vence: number; }

/** Cache local del estado público con vencimiento de 15 segundos. */
export class CacheEstadoMemoria implements CacheEstado {
  #entradas = new Map<string, Entrada>(); #ttlMs: number; #ahora: () => number;
  #aciertos = 0; #fallos = 0; #invalidaciones = 0;
  constructor(ttlMs = 15_000, ahora: () => number = Date.now) { this.#ttlMs = ttlMs; this.#ahora = ahora; }
  obtener(id: string) {
    const entrada = this.#entradas.get(id);
    if (!entrada || entrada.vence <= this.#ahora()) { this.#entradas.delete(id); this.#fallos += 1; return undefined; }
    this.#aciertos += 1;
    return { ...entrada.valor };
  }
  guardar(valor: { id: string; nombreMascota: string; estado: string }): void { this.#entradas.set(valor.id, { valor: { ...valor }, vence: this.#ahora() + this.#ttlMs }); }
  invalidar(id?: string): void { if (id) this.#entradas.delete(id); else this.#entradas.clear(); this.#invalidaciones += 1; }
  metricas() { return { aciertos: this.#aciertos, fallos: this.#fallos, invalidaciones: this.#invalidaciones }; }
}
