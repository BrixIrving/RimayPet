import { Mascota, Propietario } from "../dominio/propietario.ts";
import { ErrorDePerfiles } from "../dominio/errores.ts";
import type { RepositorioPerfiles } from "./ports/repositorio-perfiles.ts";

export class CrearPropietario {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(id: string, nombre: string): Promise<void> { await this.#repo.guardarPropietario(new Propietario(id, nombre)); }
}
/** HU01: registrar el perfil de una mascota. */
export class RegistrarMascota {
  #repo: RepositorioPerfiles; #generarId: () => string;
  constructor(repo: RepositorioPerfiles, generarId: () => string) { this.#repo = repo; this.#generarId = generarId; }
  async ejecutar(idPropietario: string, nombre: string, especie: string): Promise<{ id: string }> {
    if (!await this.#repo.buscarPropietario(idPropietario)) throw new ErrorDePerfiles("El propietario no existe.");
    const m = new Mascota(this.#generarId(), nombre, idPropietario, especie);
    await this.#repo.guardarMascota(m);
    return { id: m.id };
  }
}
/** HU15: fijar la ubicación aproximada y el radio de alerta. */
export class FijarUbicacionYRadio {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(idPropietario: string, latitud: number, longitud: number, radioKm: number): Promise<void> {
    const p = await this.#repo.buscarPropietario(idPropietario);
    if (!p) throw new ErrorDePerfiles("El propietario no existe.");
    p.fijarUbicacion(latitud, longitud, radioKm);
    await this.#repo.guardarPropietario(p);
  }
}
