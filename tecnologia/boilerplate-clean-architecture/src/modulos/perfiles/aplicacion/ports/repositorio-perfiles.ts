import type { Mascota, Propietario } from "../../dominio/propietario.ts";

export interface RepositorioPerfiles {
  guardarPropietario(p: Propietario): Promise<void> | void;
  crearPropietarioSiNoExiste(p: Propietario): Promise<void> | void;
  buscarPropietario(id: string): Promise<Propietario | null> | Propietario | null;
  guardarMascota(m: Mascota): Promise<void> | void;
  buscarMascota(id: string): Promise<Mascota | null> | Mascota | null;
  listarMascotasPorPropietario(idPropietario: string): Promise<Mascota[]> | Mascota[];
  listarMascotasPublicas(): Promise<Array<{ id: string; nombre: string; especie: string; idPropietario: string; nombrePropietario: string; fotoPropietarioUrl?: string }>> | Array<{ id: string; nombre: string; especie: string; idPropietario: string; nombrePropietario: string; fotoPropietarioUrl?: string }>;
  /** Propietarios con alertas activas dentro de la distancia dada (PostGIS en producción). */
  propietariosCercanos(latitud: number, longitud: number, radioKm: number): Promise<Propietario[]> | Propietario[];
}
