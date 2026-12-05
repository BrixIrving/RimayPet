import { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { EstadoReporte } from "../dominio/reporte.ts";
import { ErrorDeAutorizacion, ErrorDeDominio, ReporteNoEncontrado } from "../dominio/errores.ts";
import type { CacheEstado, ConsultaMascotas, NotificadorCacheEstado, RepositorioReportes } from "./ports.ts";
import type { UnidadDeTrabajo } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { crearEvento } from "../../../compartido/eventos/evento.ts";
import { Ubicacion } from "../dominio/ubicacion.ts";

export interface Dependencias {
  repositorio: RepositorioReportes; mascotas: ConsultaMascotas; uow: UnidadDeTrabajo;
  generarId: () => string; ahora: () => string; cacheEstado?: CacheEstado; notificadorCache?: NotificadorCacheEstado;
}
export interface ReportarDto { idPropietario: string; idMascota: string; descripcion?: string; latitud: number; longitud: number; radioKm?: number; claveIdempotencia?: string; }

/** HU04: reportar una mascota perdida. Guarda el reporte y el evento en la misma transacción. */
export class ReportarMascotaPerdida {
  #d: Dependencias;
  constructor(d: Dependencias) { this.#d = d; }
  async ejecutar(dto: ReportarDto): Promise<{ id: string; estado: EstadoReporte }> {
    const clave = dto.claveIdempotencia?.trim();
    if (clave && this.#d.repositorio.buscarPorClaveIdempotencia) {
      const existente = await this.#d.repositorio.buscarPorClaveIdempotencia(dto.idPropietario, clave);
      if (existente) return { id: existente.id, estado: existente.estado };
    }
    const mascota = await this.#d.mascotas.obtenerMascota(dto.idMascota);
    if (!mascota || mascota.idPropietario !== dto.idPropietario) throw new ErrorDeAutorizacion("La mascota no pertenece al usuario.");
    const reporte = ReporteMascotaPerdida.crear({ ...dto, id: this.#d.generarId(), nombreMascota: mascota.nombre });
    try {
      await this.#d.uow.ejecutar(async (tx) => {
        await this.#d.repositorio.guardar(reporte, tx, clave);
        tx.publicar(crearEvento("MascotaPerdidaReportada", {
          idReporte: reporte.id, idPropietario: reporte.idPropietario, nombreMascota: reporte.nombreMascota,
          latitud: reporte.ubicacion.latitud, longitud: reporte.ubicacion.longitud, radioKm: reporte.radio.km,
        }, this.#d.generarId(), this.#d.ahora()));
      });
    } catch (error) {
      const pgCode = (error as { code?: unknown })?.code;
      if (clave && pgCode === "23505" && this.#d.repositorio.buscarPorClaveIdempotencia) {
        const existente = await this.#d.repositorio.buscarPorClaveIdempotencia(dto.idPropietario, clave);
        if (existente) return { id: existente.id, estado: existente.estado };
      }
      throw error;
    }
    return { id: reporte.id, estado: reporte.estado };
  }
}
/** HU17: actualizar el estado del reporte (solo su propietario). */
export class ActualizarEstadoReporte {
  #d: Dependencias;
  constructor(d: Dependencias) { this.#d = d; }
  async ejecutar(dto: { idPropietario: string; idReporte: string; estado: EstadoReporte }): Promise<{ id: string; estado: EstadoReporte }> {
    const reporte = await this.#d.repositorio.buscarPorId(dto.idReporte);
    if (!reporte) throw new ReporteNoEncontrado(dto.idReporte);
    if (reporte.idPropietario !== dto.idPropietario) throw new ErrorDeAutorizacion("Solo el propietario puede actualizar el reporte.");
    if (!["avistada", "encontrada"].includes(dto.estado)) throw new ErrorDeDominio("Estado no permitido.");
    reporte.cambiarEstado(dto.estado);
    await this.#d.uow.ejecutar(async (tx) => {
      await this.#d.repositorio.guardar(reporte, tx);
      tx.publicar(crearEvento("EstadoReporteCambiado", { idReporte: reporte.id, estado: reporte.estado }, this.#d.generarId(), this.#d.ahora()));
      await this.#d.notificadorCache?.notificar(tx, reporte.id);
    });
    this.#d.cacheEstado?.invalidar(reporte.id);
    return { id: reporte.id, estado: reporte.estado };
  }
}
export class ConsultarEstado {
  #repo: RepositorioReportes; #cache?: CacheEstado;
  constructor(repo: RepositorioReportes, cache?: CacheEstado) { this.#repo = repo; this.#cache = cache; }
  async ejecutar(id: string): Promise<{ id: string; nombreMascota: string; estado: EstadoReporte }> {
    const cache = this.#cache?.obtener(id);
    if (cache) return cache as { id: string; nombreMascota: string; estado: EstadoReporte };
    const r = await this.#repo.buscarPorId(id);
    if (!r) throw new ReporteNoEncontrado(id);
    const valor = { id: r.id, nombreMascota: r.nombreMascota, estado: r.estado };
    this.#cache?.guardar(valor);
    return valor;
  }
}

/** HU16: registra una ubicación aproximada y publica el avistamiento atómicamente. */
export class RegistrarAvistamiento {
  #d: Dependencias;
  constructor(d: Dependencias) { this.#d = d; }
  async ejecutar(dto: { idReporte: string; idUsuario: string; latitud: number; longitud: number }): Promise<{ id: string }> {
    if (!await this.#d.repositorio.buscarPorId(dto.idReporte)) throw new ReporteNoEncontrado(dto.idReporte);
    const id = this.#d.generarId();
    const ubicacion = new Ubicacion(dto.latitud, dto.longitud);
    await this.#d.uow.ejecutar(async (tx) => {
      if (!this.#d.repositorio.registrarAvistamiento) throw new Error("El repositorio no admite registrar avistamientos.");
      await this.#d.repositorio.registrarAvistamiento({ ...dto, id, latitud: ubicacion.latitud, longitud: ubicacion.longitud }, tx);
      tx.publicar(crearEvento("AvistamientoRegistrado", { idAvistamiento: id, idReporte: dto.idReporte, idUsuario: dto.idUsuario, latitud: ubicacion.latitud, longitud: ubicacion.longitud }, this.#d.generarId(), this.#d.ahora()));
    });
    return { id };
  }
}
