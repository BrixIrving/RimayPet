import type { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export interface RepositorioReportes {
  guardar(reporte: ReporteMascotaPerdida, tx: ContextoTx): void;
  buscarPorId(id: string): ReporteMascotaPerdida | null;
}
/** Información de mascotas que Alertas necesita de otro módulo (se implementa con la fachada de Perfiles). */
export interface ConsultaMascotas {
  obtenerMascota(id: string): { id: string; nombre: string; idPropietario: string } | null;
}
