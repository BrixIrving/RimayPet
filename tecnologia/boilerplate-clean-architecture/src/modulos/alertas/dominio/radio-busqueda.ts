import { ErrorDeDominio } from "./errores.ts";

export class RadioBusqueda {
  static readonly MIN_KM = 0.5;
  static readonly MAX_KM = 20;
  static readonly POR_DEFECTO_KM = 5;
  readonly km: number;
  constructor(km: number = RadioBusqueda.POR_DEFECTO_KM) {
    if (!Number.isFinite(km) || km < RadioBusqueda.MIN_KM || km > RadioBusqueda.MAX_KM)
      throw new ErrorDeDominio(`El radio debe estar entre ${RadioBusqueda.MIN_KM} y ${RadioBusqueda.MAX_KM} km.`);
    this.km = km;
  }
}
