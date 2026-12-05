import type { CacheFeed, PaginaFeed } from "../aplicacion/ports.ts";

interface Entrada { pagina: PaginaFeed; vence: number; }

/** Cache-aside local a cada réplica, con TTL por defecto de 30 segundos. */
export class CacheFeedMemoria implements CacheFeed {
  #entradas = new Map<string, Entrada>();
  #ttlMs: number;
  #ahora: () => number;
  #aciertos = 0; #fallos = 0; #invalidaciones = 0; #consultas = 0; #duracionConsultaMs = 0;
  constructor(ttlMs = 30_000, ahora: () => number = Date.now) { this.#ttlMs = ttlMs; this.#ahora = ahora; }
  obtener(clave: string): PaginaFeed | undefined {
    const entrada = this.#entradas.get(clave);
    if (!entrada || entrada.vence <= this.#ahora()) { this.#entradas.delete(clave); this.#fallos += 1; return undefined; }
    this.#aciertos += 1;
    return structuredClone(entrada.pagina);
  }
  guardar(clave: string, pagina: PaginaFeed): void { this.#entradas.set(clave, { pagina: structuredClone(pagina), vence: this.#ahora() + this.#ttlMs }); }
  invalidarTodo(): void { this.#entradas.clear(); this.#invalidaciones += 1; }
  registrarConsulta(ms: number): void { this.#consultas += 1; this.#duracionConsultaMs += Math.max(0, ms); }
  metricas() { return { aciertos: this.#aciertos, fallos: this.#fallos, invalidaciones: this.#invalidaciones, consultas: this.#consultas, duracionConsultaMs: this.#duracionConsultaMs }; }
}
