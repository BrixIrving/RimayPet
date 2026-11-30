import type { EventoDominio } from "./evento.ts";
import type { BandejaDeSalida, RegistroBandeja } from "./bandeja.ts";

export class BandejaMemoria implements BandejaDeSalida {
  #registros: RegistroBandeja[] = [];
  agregar(evento: EventoDominio): void {
    this.#registros.push({ evento, estado: "pendiente", intentos: 0 });
  }
  pendientes(limite: number): RegistroBandeja[] {
    return this.#registros.filter((r) => r.estado === "pendiente").slice(0, limite);
  }
  marcarProcesado(id: string): void {
    const r = this.#registros.find((x) => x.evento.id === id);
    if (r) r.estado = "procesado";
  }
  registrarFallo(id: string, error: string, maxIntentos: number): void {
    const r = this.#registros.find((x) => x.evento.id === id);
    if (!r) return;
    r.intentos += 1;
    r.ultimoError = error;
    if (r.intentos >= maxIntentos) r.estado = "fallido";
  }
  fallidos(): RegistroBandeja[] {
    return this.#registros.filter((r) => r.estado === "fallido");
  }
  todos(): RegistroBandeja[] {
    return [...this.#registros];
  }
}
