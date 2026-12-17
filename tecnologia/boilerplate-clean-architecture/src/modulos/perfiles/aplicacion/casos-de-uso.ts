import { Mascota, Propietario } from "../dominio/propietario.ts";
import { ErrorDePerfiles } from "../dominio/errores.ts";
import type { RepositorioPerfiles } from "./ports/repositorio-perfiles.ts";
import type { MascotaDto } from "../dominio/propietario.ts";

export class CrearPropietario {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(id: string, nombre: string): Promise<void> { await this.#repo.guardarPropietario(new Propietario(id, nombre)); }
}
export class AsegurarPropietario {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(id: string, nombre: string): Promise<void> {
    await this.#repo.crearPropietarioSiNoExiste(new Propietario(id, nombre));
  }
}
export class ActualizarPerfilPropietario {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(id: string, cambios: { nombre: string; fotoUrl?: string | null }) {
    const propietario = await this.#repo.buscarPropietario(id);
    if (!propietario) throw new ErrorDePerfiles("El propietario no existe.");
    propietario.actualizarPerfil(cambios.nombre, cambios.fotoUrl);
    await this.#repo.guardarPropietario(propietario);
    return { id: propietario.id, nombre: propietario.nombre, fotoUrl: propietario.fotoUrl ?? null };
  }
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

/** Lista únicamente las mascotas pertenecientes al propietario autenticado. */
export class ListarMascotasPropias {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(idPropietario: string): Promise<MascotaDto[]> {
    const mascotas = await this.#repo.listarMascotasPorPropietario(idPropietario);
    return mascotas.map((m) => ({ id: m.id, nombre: m.nombre, idPropietario: m.idPropietario, especie: m.especie }));
  }
}

/** Consulta una mascota únicamente para su propietario. */
export class ConsultarMascotaPropia {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(idPropietario: string, idMascota: string): Promise<MascotaDto | null> {
    const mascota = await this.#repo.buscarMascota(idMascota);
    if (!mascota || mascota.idPropietario !== idPropietario) return null;
    return { id: mascota.id, nombre: mascota.nombre, idPropietario: mascota.idPropietario, especie: mascota.especie };
  }
}

/** Actualiza únicamente campos de una mascota que pertenece al propietario. */
export class ActualizarMascotaPropia {
  #repo: RepositorioPerfiles;
  constructor(repo: RepositorioPerfiles) { this.#repo = repo; }
  async ejecutar(idPropietario: string, idMascota: string, cambios: { nombre?: string; especie?: string }): Promise<MascotaDto | null> {
    const mascota = await this.#repo.buscarMascota(idMascota);
    if (!mascota || mascota.idPropietario !== idPropietario) return null;
    const actualizada = new Mascota(mascota.id, cambios.nombre ?? mascota.nombre, mascota.idPropietario, cambios.especie ?? mascota.especie);
    if (!actualizada.especie.trim()) throw new ErrorDePerfiles("La mascota necesita una especie.");
    await this.#repo.guardarMascota(actualizada);
    return { id: actualizada.id, nombre: actualizada.nombre, idPropietario: actualizada.idPropietario, especie: actualizada.especie };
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
