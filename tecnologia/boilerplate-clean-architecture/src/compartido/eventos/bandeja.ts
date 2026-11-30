import type { EventoDominio } from "./evento.ts";

export interface RegistroBandeja {
  evento: EventoDominio;
  estado: "pendiente" | "procesado" | "fallido";
  intentos: number;
  ultimoError?: string;
}
/** Puerto de la bandeja de salida (outbox). El adaptador de producción usa una tabla de PostgreSQL. */
export interface BandejaDeSalida {
  agregar(evento: EventoDominio): void;
  pendientes(limite: number): RegistroBandeja[];
  marcarProcesado(id: string): void;
  registrarFallo(id: string, error: string, maxIntentos: number): void;
  fallidos(): RegistroBandeja[];
}
