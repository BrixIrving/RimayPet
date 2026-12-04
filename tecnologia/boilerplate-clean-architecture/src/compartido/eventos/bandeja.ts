import type { EventoDominio } from "./evento.ts";

export interface RegistroBandeja {
  evento: EventoDominio;
  estado: "pendiente" | "procesado" | "fallido";
  intentos: number;
  ultimoError?: string;
}
export type ProcesadorBloqueo = (registro: RegistroBandeja) => Promise<void>;
/** Puerto de la bandeja de salida (outbox). El adaptador de producción usa una tabla de PostgreSQL. */
export interface BandejaDeSalida {
  agregar(evento: EventoDominio): Promise<void> | void;
  pendientes(limite: number): Promise<RegistroBandeja[]> | RegistroBandeja[];
  marcarProcesado(id: string): Promise<void> | void;
  registrarFallo(id: string, error: string, maxIntentos: number): Promise<void> | void;
  fallidos(): Promise<RegistroBandeja[]> | RegistroBandeja[];
  /** PostgreSQL mantiene los bloqueos FOR UPDATE durante la entrega; memoria no necesita este adaptador. */
  despacharConBloqueo?(limite: number, procesar: ProcesadorBloqueo, maxIntentos: number): Promise<number>;
}
