import { ErrorDeAutorizacion, ErrorDeDominio, ReporteNoEncontrado } from "../dominio/errores.ts";
import type { ActualizarEstadoReporte, ConsultarEstado, RegistrarAvistamiento, ReportarMascotaPerdida } from "../aplicacion/casos-de-uso.ts";

export interface Respuesta { estado: number; cuerpo: unknown; }

/** Controlador sin framework: devuelve estado y cuerpo; el servidor HTTP solo adapta la entrada y la salida. */
export class ControladorAlertas {
  #reportar: ReportarMascotaPerdida; #actualizar: ActualizarEstadoReporte; #consultar: ConsultarEstado; #avistamiento: RegistrarAvistamiento;
  constructor(reportar: ReportarMascotaPerdida, actualizar: ActualizarEstadoReporte, consultar: ConsultarEstado, avistamiento: RegistrarAvistamiento) {
    this.#reportar = reportar; this.#actualizar = actualizar; this.#consultar = consultar; this.#avistamiento = avistamiento;
  }
  async postAlerta(idUsuario: string, cuerpo: any, claveIdempotencia?: string): Promise<Respuesta> {
    if (claveIdempotencia !== undefined && (claveIdempotencia.trim().length === 0 || claveIdempotencia.length > 255))
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Idempotency-Key debe contener entre 1 y 255 caracteres." } };
    try { return { estado: 201, cuerpo: await this.#reportar.ejecutar({ ...cuerpo, idPropietario: idUsuario, claveIdempotencia }) }; }
    catch (e) { return this.#error(e); }
  }
  async patchEstado(idUsuario: string, idReporte: string, cuerpo: any): Promise<Respuesta> {
    try { return { estado: 200, cuerpo: await this.#actualizar.ejecutar({ idPropietario: idUsuario, idReporte, estado: cuerpo?.estado }) }; }
    catch (e) { return this.#error(e); }
  }
  async postAvistamiento(idUsuario: string, idReporte: string, cuerpo: any): Promise<Respuesta> {
    try { return { estado: 201, cuerpo: await this.#avistamiento.ejecutar({ ...cuerpo, idReporte, idUsuario }) }; }
    catch (e) { return this.#error(e); }
  }
  async getEstado(idReporte: string): Promise<Respuesta> {
    try { return { estado: 200, cuerpo: await this.#consultar.ejecutar(idReporte) }; }
    catch (e) { return this.#error(e); }
  }
  #error(e: unknown): Respuesta {
    if (e instanceof ErrorDeDominio) return { estado: 422, cuerpo: { title: "Datos no válidos", detail: e.message, status: 422 } };
    if (e instanceof ErrorDeAutorizacion) return { estado: 403, cuerpo: { title: "Prohibido", detail: e.message, status: 403 } };
    if (e instanceof ReporteNoEncontrado) return { estado: 404, cuerpo: { title: "No encontrado", detail: e.message, status: 404 } };
    return { estado: 500, cuerpo: { title: "Error interno", status: 500 } };
  }
}
