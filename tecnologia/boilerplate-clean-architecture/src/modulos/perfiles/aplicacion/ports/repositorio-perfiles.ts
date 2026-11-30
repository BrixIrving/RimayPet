import type { Mascota, Propietario } from "../../dominio/propietario.ts";

export interface RepositorioPerfiles {
  guardarPropietario(p: Propietario): void;
  buscarPropietario(id: string): Propietario | null;
  guardarMascota(m: Mascota): void;
  buscarMascota(id: string): Mascota | null;
  /** Propietarios con alertas activas dentro de la distancia dada (PostGIS en producción). */
  propietariosCercanos(latitud: number, longitud: number, radioKm: number): Propietario[];
}
