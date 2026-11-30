import { ErrorDeDominio } from "./errores.ts";
import { Ubicacion } from "./ubicacion.ts";
import { RadioBusqueda } from "./radio-busqueda.ts";

export type EstadoReporte = "perdida" | "avistada" | "encontrada";

export interface DatosReporte {
  id: string; idMascota: string; idPropietario: string; nombreMascota: string;
  descripcion?: string; latitud: number; longitud: number; radioKm?: number;
}

/** Entidad: reporte de una mascota perdida. Solo se crea con `crear`. */
export class ReporteMascotaPerdida {
  readonly id: string;
  readonly idMascota: string;
  readonly idPropietario: string;
  readonly nombreMascota: string;
  readonly descripcion: string;
  readonly ubicacion: Ubicacion;
  readonly radio: RadioBusqueda;
  #estado: EstadoReporte;
  private constructor(d: DatosReporte, ubicacion: Ubicacion, radio: RadioBusqueda) {
    this.id = d.id; this.idMascota = d.idMascota; this.idPropietario = d.idPropietario;
    this.nombreMascota = d.nombreMascota; this.descripcion = d.descripcion ?? "";
    this.ubicacion = ubicacion; this.radio = radio; this.#estado = "perdida";
  }
  static crear(d: DatosReporte): ReporteMascotaPerdida {
    if (!d.id) throw new ErrorDeDominio("El reporte necesita un identificador.");
    if (!d.idMascota || !d.idPropietario) throw new ErrorDeDominio("El reporte debe indicar la mascota y su propietario.");
    return new ReporteMascotaPerdida(d, new Ubicacion(d.latitud, d.longitud), new RadioBusqueda(d.radioKm));
  }
  get estado(): EstadoReporte { return this.#estado; }
  cambiarEstado(nuevo: EstadoReporte): void {
    if (this.#estado === "encontrada") throw new ErrorDeDominio("Un reporte encontrado no puede cambiar de estado.");
    if (nuevo === "perdida") throw new ErrorDeDominio("Un reporte no puede volver al estado perdida.");
    this.#estado = nuevo;
  }
}
