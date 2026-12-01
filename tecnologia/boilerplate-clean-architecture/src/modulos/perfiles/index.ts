// Fachada pública del módulo Perfiles: único punto de entrada para los demás módulos.
import type { MascotaDto } from "./dominio/propietario.ts";
import { CrearPropietario, FijarUbicacionYRadio, RegistrarMascota } from "./aplicacion/casos-de-uso.ts";
import { RepositorioPerfilesMemoria } from "./infraestructura/repositorio-perfiles-memoria.ts";
import type { RepositorioPerfiles } from "./aplicacion/ports/repositorio-perfiles.ts";
import { ControladorPerfiles } from "./presentacion/controlador-perfiles.ts";

export type { MascotaDto };
export interface PerfilesFachada {
  controlador: ControladorPerfiles;
  crearPropietario(id: string, nombre: string): Promise<void>;
  registrarMascota(idPropietario: string, nombre: string, especie: string): Promise<{ id: string }>;
  fijarUbicacionYRadio(idPropietario: string, latitud: number, longitud: number, radioKm: number): Promise<void>;
  obtenerMascota(id: string): Promise<MascotaDto | null>;
  destinatariosEnRadio(latitud: number, longitud: number, radioKm: number): Promise<string[]>;
}
export function crearModuloPerfiles(generarId: () => string, repo: RepositorioPerfiles = new RepositorioPerfilesMemoria()): PerfilesFachada {
  const crear = new CrearPropietario(repo), registrar = new RegistrarMascota(repo, generarId), fijar = new FijarUbicacionYRadio(repo);
  const operaciones: Omit<PerfilesFachada, "controlador"> = {
    crearPropietario: async (id, nombre) => { await crear.ejecutar(id, nombre); },
    registrarMascota: (p, n, e) => registrar.ejecutar(p, n, e),
    fijarUbicacionYRadio: (p, la, lo, r) => fijar.ejecutar(p, la, lo, r),
    obtenerMascota: async (id) => {
      const m = await repo.buscarMascota(id);
      return m ? { id: m.id, nombre: m.nombre, idPropietario: m.idPropietario, especie: m.especie } : null;
    },
    destinatariosEnRadio: async (la, lo, r) => (await repo.propietariosCercanos(la, lo, r)).map((p) => p.id),
  };
  return { ...operaciones, controlador: new ControladorPerfiles(operaciones) };
}
