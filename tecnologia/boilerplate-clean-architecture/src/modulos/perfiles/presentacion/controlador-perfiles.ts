import { ErrorDePerfiles } from "../dominio/errores.ts";
import type { PerfilesFachada } from "../index.ts";

export interface RespuestaPerfiles { estado: number; cuerpo: unknown; }

/** Controlador sin framework para los endpoints del módulo Perfiles. */
export class ControladorPerfiles {
  #perfiles: Pick<PerfilesFachada, "registrarMascota" | "fijarUbicacionYRadio">;
  constructor(perfiles: Pick<PerfilesFachada, "registrarMascota" | "fijarUbicacionYRadio">) { this.#perfiles = perfiles; }
  async postMascota(idPropietario: string, cuerpo: { nombre?: unknown; especie?: unknown }): Promise<RespuestaPerfiles> {
    if (typeof cuerpo?.nombre !== "string" || typeof cuerpo?.especie !== "string" || !cuerpo.nombre.trim() || !cuerpo.especie.trim())
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Nombre y especie son obligatorios." } };
    try { return { estado: 201, cuerpo: await this.#perfiles.registrarMascota(idPropietario, cuerpo.nombre, cuerpo.especie) }; }
    catch (error) { return this.#error(error); }
  }
  async putUbicacion(idPropietario: string, cuerpo: { latitud?: unknown; longitud?: unknown; radioKm?: unknown }): Promise<RespuestaPerfiles> {
    if (typeof cuerpo?.latitud !== "number" || typeof cuerpo?.longitud !== "number" || typeof cuerpo?.radioKm !== "number")
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Latitud, longitud y radio son obligatorios." } };
    try {
      await this.#perfiles.fijarUbicacionYRadio(idPropietario, cuerpo.latitud, cuerpo.longitud, cuerpo.radioKm);
      return { estado: 200, cuerpo: { estado: "actualizado" } };
    } catch (error) { return this.#error(error); }
  }
  #error(error: unknown): RespuestaPerfiles {
    if (error instanceof ErrorDePerfiles) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: error.message } };
    return { estado: 500, cuerpo: { type: "about:blank", title: "Error interno", status: 500 } };
  }
}
