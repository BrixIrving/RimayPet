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
  nombre: string;
  fotoUrl?: string;
  latitud?: number;
  longitud?: number;
  radio: RadioAlerta = new RadioAlerta(5);
  alertasActivas = true;
  constructor(id: string, nombre: string) { this.id = id; this.nombre = nombre; }
  actualizarPerfil(nombre: string, fotoUrl?: string | null): void {
    if (!nombre.trim()) throw new ErrorDePerfiles("El nombre visible es obligatorio.");
    if (fotoUrl !== undefined && fotoUrl !== null) {
      let url: URL;
      try { url = new URL(fotoUrl); } catch { throw new ErrorDePerfiles("La foto de perfil debe ser una URL válida."); }
      if (!["http:", "https:"].includes(url.protocol)) throw new ErrorDePerfiles("La foto de perfil debe usar HTTP o HTTPS.");
    }
    this.nombre = nombre.trim();
    if (fotoUrl !== undefined) this.fotoUrl = fotoUrl ?? undefined;
  }
  fijarUbicacion(latitud: number, longitud: number, radioKm: number): void {
    if (latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180)
      throw new ErrorDePerfiles("Ubicación fuera de rango.");
    this.latitud = Math.round(latitud * 1000) / 1000;
    this.longitud = Math.round(longitud * 1000) / 1000;
    this.radio = new RadioAlerta(radioKm);
  }
}
