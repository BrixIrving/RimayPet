import { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { EstadoReporte } from "../dominio/reporte.ts";
import { ErrorDeAutorizacion, ErrorDeDominio, ReporteNoEncontrado } from "../dominio/errores.ts";
import type { ConsultaMascotas, RepositorioReportes } from "./ports.ts";
import type { UnidadDeTrabajo } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { crearEvento } from "../../../compartido/eventos/evento.ts";

export interface Dependencias {
  repositorio: RepositorioReportes; mascotas: ConsultaMascotas; uow: UnidadDeTrabajo;
  generarId: () => string; ahora: () => string;
}
export interface ReportarDto { idPropietario: string; idMascota: string; descripcion?: string; latitud: number; longitud: number; radioKm?: number; }

/** HU04: reportar una mascota perdida. Guarda el reporte y el evento en la misma transacción. */
export class ReportarMascotaPerdida {
  #d: Dependencias;
  constructor(d: Dependencias) { this.#d = d; }
  async ejecutar(dto: ReportarDto): Promise<{ id: string; estado: EstadoReporte }> {
    const mascota = this.#d.mascotas.obtenerMascota(dto.idMascota);
    if (!mascota || mascota.idPropietario !== dto.idPropietario) throw new ErrorDeAutorizacion("La mascota no pertenece al usuario.");
    const reporte = ReporteMascotaPerdida.crear({ ...dto, id: this.#d.generarId(), nombreMascota: mascota.nombre });
    await this.#d.uow.ejecutar((tx) => {
      this.#d.repositorio.guardar(reporte, tx);
      tx.publicar(crearEvento("MascotaPerdidaReportada", {
        idReporte: reporte.id, idPropietario: reporte.idPropietario, nombreMascota: reporte.nombreMascota,
        latitud: reporte.ubicacion.latitud, longitud: reporte.ubicacion.longitud, radioKm: reporte.radio.km,
      }, this.#d.generarId(), this.#d.ahora()));
    });
    return { id: reporte.id, estado: reporte.estado };
  }
}
/** HU17: actualizar el estado del reporte (solo su propietario). */
export class ActualizarEstadoReporte {
  #d: Dependencias;
  constructor(d: Dependencias) { this.#d = d; }
  async ejecutar(dto: { idPropietario: string; idReporte: string; estado: EstadoReporte }): Promise<{ id: string; estado: EstadoReporte }> {
    const reporte = this.#d.repositorio.buscarPorId(dto.idReporte);
    if (!reporte) throw new ReporteNoEncontrado(dto.idReporte);
    if (reporte.idPropietario !== dto.idPropietario) throw new ErrorDeAutorizacion("Solo el propietario puede actualizar el reporte.");
    if (!["avistada", "encontrada"].includes(dto.estado)) throw new ErrorDeDominio("Estado no permitido.");
    reporte.cambiarEstado(dto.estado);
    await this.#d.uow.ejecutar((tx) => {
      this.#d.repositorio.guardar(reporte, tx);
      tx.publicar(crearEvento("EstadoReporteCambiado", { idReporte: reporte.id, estado: reporte.estado }, this.#d.generarId(), this.#d.ahora()));
    });
    return { id: reporte.id, estado: reporte.estado };
  }
}
export class ConsultarEstado {
  #repo: RepositorioReportes;
  constructor(repo: RepositorioReportes) { this.#repo = repo; }
  ejecutar(id: string): { id: string; nombreMascota: string; estado: EstadoReporte } {
    const r = this.#repo.buscarPorId(id);
    if (!r) throw new ReporteNoEncontrado(id);
    return { id: r.id, nombreMascota: r.nombreMascota, estado: r.estado };
  }
}
