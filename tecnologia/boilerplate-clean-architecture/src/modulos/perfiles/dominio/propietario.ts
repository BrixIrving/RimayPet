import { ErrorDePerfiles } from "./errores.ts";
import { RadioAlerta } from "./radio-alerta.ts";

export interface MascotaDto { id: string; nombre: string; idPropietario: string; especie: string; }

export class Mascota {
  readonly id: string;
  readonly nombre: string;
  readonly idPropietario: string;
  readonly especie: string;
  constructor(id: string, nombre: string, idPropietario: string, especie: string) {
    if (!nombre.trim()) throw new ErrorDePerfiles("La mascota necesita un nombre.");
    this.id = id; this.nombre = nombre.trim(); this.idPropietario = idPropietario; this.especie = especie;
  }
}

export class Propietario {
  readonly id: string;
  readonly nombre: string;
  latitud?: number;
  longitud?: number;
  radio: RadioAlerta = new RadioAlerta(5);
  alertasActivas = true;
  constructor(id: string, nombre: string) { this.id = id; this.nombre = nombre; }
  fijarUbicacion(latitud: number, longitud: number, radioKm: number): void {
    if (latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180)
      throw new ErrorDePerfiles("Ubicación fuera de rango.");
    this.latitud = Math.round(latitud * 1000) / 1000;
    this.longitud = Math.round(longitud * 1000) / 1000;
    this.radio = new RadioAlerta(radioKm);
  }
}
