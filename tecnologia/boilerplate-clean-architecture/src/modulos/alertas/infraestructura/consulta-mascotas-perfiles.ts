import type { ConsultaMascotas } from "../aplicacion/ports.ts";
import type { PerfilesFachada } from "../../perfiles/index.ts";

/** Adaptador: Alertas consulta a Perfiles solo mediante su fachada pública. */
export class ConsultaMascotasPerfiles implements ConsultaMascotas {
  #perfiles: PerfilesFachada;
  constructor(perfiles: PerfilesFachada) { this.#perfiles = perfiles; }
  async obtenerMascota(id: string) { return this.#perfiles.obtenerMascota(id); }
}
