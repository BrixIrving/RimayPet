import { ErrorDePerfiles } from "./errores.ts";

/** Objeto de valor: radio de alerta preferido por el usuario, de 0,5 a 20 km. */
export class RadioAlerta {
  static readonly MIN_KM = 0.5;
  static readonly MAX_KM = 20;
  readonly km: number;
  constructor(km: number) {
    if (!Number.isFinite(km) || km < RadioAlerta.MIN_KM || km > RadioAlerta.MAX_KM)
      throw new ErrorDePerfiles(`El radio debe estar entre ${RadioAlerta.MIN_KM} y ${RadioAlerta.MAX_KM} km.`);
    this.km = km;
  }
}
