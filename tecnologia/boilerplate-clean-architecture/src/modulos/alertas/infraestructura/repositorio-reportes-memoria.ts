import type { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { RepositorioReportes } from "../aplicacion/ports.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export class RepositorioReportesMemoria implements RepositorioReportes {
  #reportes = new Map<string, ReporteMascotaPerdida>();
  #clavesIdempotencia = new Map<string, string>();
  #avistamientos = new Map<string, { idReporte: string; idUsuario: string; latitud: number; longitud: number }>();
  guardar(reporte: ReporteMascotaPerdida, tx: ContextoTx, claveIdempotencia?: string): void {
    tx.alConfirmar(() => {
      this.#reportes.set(reporte.id, reporte);
      if (claveIdempotencia) this.#clavesIdempotencia.set(`${reporte.idPropietario}:${claveIdempotencia}`, reporte.id);
    });
  }
  buscarPorId(id: string): ReporteMascotaPerdida | null { return this.#reportes.get(id) ?? null; }
  buscarPorClaveIdempotencia(idPropietario: string, clave: string): ReporteMascotaPerdida | null {
    const id = this.#clavesIdempotencia.get(`${idPropietario}:${clave}`);
    return id ? this.buscarPorId(id) : null;
  }
  registrarAvistamiento(d: { id: string; idReporte: string; idUsuario: string; latitud: number; longitud: number }, tx: ContextoTx): void {
    tx.alConfirmar(() => { this.#avistamientos.set(d.id, { idReporte: d.idReporte, idUsuario: d.idUsuario, latitud: d.latitud, longitud: d.longitud }); });
  }
}
