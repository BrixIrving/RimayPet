import type { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export interface RepositorioReportes {
  guardar(reporte: ReporteMascotaPerdida, tx: ContextoTx, claveIdempotencia?: string): Promise<void> | void;
  buscarPorId(id: string): Promise<ReporteMascotaPerdida | null> | ReporteMascotaPerdida | null;
  buscarPorClaveIdempotencia?(idPropietario: string, clave: string): Promise<ReporteMascotaPerdida | null> | ReporteMascotaPerdida | null;
  registrarAvistamiento?(datos: { id: string; idReporte: string; idUsuario: string; latitud: number; longitud: number }, tx: ContextoTx): Promise<void> | void;
}
/** Información de mascotas que Alertas necesita de otro módulo (se implementa con la fachada de Perfiles). */
export interface ConsultaMascotas {
  obtenerMascota(id: string): Promise<{ id: string; nombre: string; idPropietario: string } | null> | { id: string; nombre: string; idPropietario: string } | null;
}
export interface CacheEstado {
  obtener(id: string): { id: string; nombreMascota: string; estado: string } | undefined;
  guardar(valor: { id: string; nombreMascota: string; estado: string }): void;
  invalidar(id?: string): void;
  metricas(): { aciertos: number; fallos: number; invalidaciones: number };
}
export interface NotificadorCacheEstado {
  notificar(tx: ContextoTx, idReporte: string): Promise<void>;
}
