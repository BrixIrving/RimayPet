import type { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { RepositorioReportes } from "../aplicacion/ports.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export class RepositorioReportesMemoria implements RepositorioReportes {
  #reportes = new Map<string, ReporteMascotaPerdida>();
  guardar(reporte: ReporteMascotaPerdida, tx: ContextoTx): void {
    tx.alConfirmar(() => { this.#reportes.set(reporte.id, reporte); });
  }
  buscarPorId(id: string): ReporteMascotaPerdida | null { return this.#reportes.get(id) ?? null; }
}
