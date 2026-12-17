import type { Mascota, Propietario } from "../dominio/propietario.ts";
import type { RepositorioPerfiles } from "../aplicacion/ports/repositorio-perfiles.ts";
import { distanciaKm } from "./distancia.ts";

export class RepositorioPerfilesMemoria implements RepositorioPerfiles {
  #propietarios = new Map<string, Propietario>();
  #mascotas = new Map<string, Mascota>();
  guardarPropietario(p: Propietario): void { this.#propietarios.set(p.id, p); }
  crearPropietarioSiNoExiste(p: Propietario): void {
    if (!this.#propietarios.has(p.id)) this.#propietarios.set(p.id, p);
  }
  buscarPropietario(id: string): Propietario | null { return this.#propietarios.get(id) ?? null; }
  guardarMascota(m: Mascota): void { this.#mascotas.set(m.id, m); }
  buscarMascota(id: string): Mascota | null { return this.#mascotas.get(id) ?? null; }
  listarMascotasPorPropietario(idPropietario: string): Mascota[] {
    return [...this.#mascotas.values()].filter((m) => m.idPropietario === idPropietario);
  }
  listarMascotasPublicas() {
    return [...this.#mascotas.values()].flatMap((mascota) => {
      const propietario = this.#propietarios.get(mascota.idPropietario);
      return propietario ? [{
        id: mascota.id,
        nombre: mascota.nombre,
        especie: mascota.especie,
        idPropietario: propietario.id,
        nombrePropietario: propietario.nombre,
        ...(propietario.fotoUrl ? { fotoPropietarioUrl: propietario.fotoUrl } : {}),
      }] : [];
    });
  }
  propietariosCercanos(latitud: number, longitud: number, radioKm: number): Propietario[] {
    return [...this.#propietarios.values()].filter((p) => {
      if (!p.alertasActivas || p.latitud === undefined || p.longitud === undefined) return false;
      const d = distanciaKm(latitud, longitud, p.latitud, p.longitud);
      return d <= Math.min(radioKm, p.radio.km); // el radio efectivo es el menor entre el del reporte y el del usuario
    });
  }
}
