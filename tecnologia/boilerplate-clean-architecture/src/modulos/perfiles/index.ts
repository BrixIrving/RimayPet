// Fachada pública del módulo Perfiles: único punto de entrada para los demás módulos.
import type { MascotaDto } from "./dominio/propietario.ts";
import { CrearPropietario, FijarUbicacionYRadio, RegistrarMascota } from "./aplicacion/casos-de-uso.ts";
import { RepositorioPerfilesMemoria } from "./infraestructura/repositorio-perfiles-memoria.ts";
import type { RepositorioPerfiles } from "./aplicacion/ports/repositorio-perfiles.ts";

export type { MascotaDto };
export interface PerfilesFachada {
  crearPropietario(id: string, nombre: string): void;
  registrarMascota(idPropietario: string, nombre: string, especie: string): { id: string };
  fijarUbicacionYRadio(idPropietario: string, latitud: number, longitud: number, radioKm: number): void;
  obtenerMascota(id: string): MascotaDto | null;
  destinatariosEnRadio(latitud: number, longitud: number, radioKm: number): string[];
}
export function crearModuloPerfiles(generarId: () => string, repo: RepositorioPerfiles = new RepositorioPerfilesMemoria()): PerfilesFachada {
  const crear = new CrearPropietario(repo), registrar = new RegistrarMascota(repo, generarId), fijar = new FijarUbicacionYRadio(repo);
  return {
    crearPropietario: (id, nombre) => crear.ejecutar(id, nombre),
    registrarMascota: (p, n, e) => registrar.ejecutar(p, n, e),
    fijarUbicacionYRadio: (p, la, lo, r) => fijar.ejecutar(p, la, lo, r),
    obtenerMascota: (id) => {
      const m = repo.buscarMascota(id);
      return m ? { id: m.id, nombre: m.nombre, idPropietario: m.idPropietario, especie: m.especie } : null;
    },
    destinatariosEnRadio: (la, lo, r) => repo.propietariosCercanos(la, lo, r).map((p) => p.id),
  };
}
