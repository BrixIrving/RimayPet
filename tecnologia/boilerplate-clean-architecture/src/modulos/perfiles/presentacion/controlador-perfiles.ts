import { ErrorDePerfiles } from "../dominio/errores.ts";
import type { PerfilesFachada } from "../index.ts";

export interface RespuestaPerfiles { estado: number; cuerpo: unknown; }

/** Controlador sin framework para los endpoints del módulo Perfiles. */
export class ControladorPerfiles {
  #perfiles: Pick<PerfilesFachada, "registrarMascota" | "fijarUbicacionYRadio" | "listarMascotasPropias" | "consultarMascotaPropia" | "actualizarMascotaPropia" | "obtenerPerfil" | "actualizarPerfil" | "listarMascotasPublicas">;
  constructor(perfiles: Pick<PerfilesFachada, "registrarMascota" | "fijarUbicacionYRadio" | "listarMascotasPropias" | "consultarMascotaPropia" | "actualizarMascotaPropia" | "obtenerPerfil" | "actualizarPerfil" | "listarMascotasPublicas">) { this.#perfiles = perfiles; }
  async getPerfil(idPropietario: string): Promise<RespuestaPerfiles> {
    const perfil = await this.#perfiles.obtenerPerfil(idPropietario);
    return perfil
      ? { estado: 200, cuerpo: perfil }
      : { estado: 404, cuerpo: { type: "about:blank", title: "No encontrado", status: 404, detail: "No se encontró el perfil." } };
  }
  async patchPerfil(idPropietario: string, cuerpo: { nombre?: unknown; fotoUrl?: unknown }): Promise<RespuestaPerfiles> {
    if (typeof cuerpo?.nombre !== "string" || !cuerpo.nombre.trim() ||
      (cuerpo.fotoUrl !== undefined && cuerpo.fotoUrl !== null && (typeof cuerpo.fotoUrl !== "string" || !/^https?:\/\//i.test(cuerpo.fotoUrl))))
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "El nombre es obligatorio y la foto debe ser una URL HTTP o HTTPS válida." } };
    try {
      return { estado: 200, cuerpo: await this.#perfiles.actualizarPerfil(idPropietario, { nombre: cuerpo.nombre, fotoUrl: cuerpo.fotoUrl as string | null | undefined }) };
    } catch (error) { return this.#error(error); }
  }
  async getMascotasPublicas(idPropietario: string): Promise<RespuestaPerfiles> {
    const mascotas = await this.#perfiles.listarMascotasPublicas();
    return { estado: 200, cuerpo: { mascotas: mascotas.filter((m) => m.idPropietario !== idPropietario) } };
  }
  async getMascotas(idPropietario: string): Promise<RespuestaPerfiles> {
    const mascotas = await this.#perfiles.listarMascotasPropias(idPropietario);
    return {
      estado: 200,
      cuerpo: { mascotas: mascotas.map((m) => ({ id: m.id, nombre: m.nombre, especie: m.especie })) },
    };
  }
  async postMascota(idPropietario: string, cuerpo: { nombre?: unknown; especie?: unknown }): Promise<RespuestaPerfiles> {
    if (typeof cuerpo?.nombre !== "string" || typeof cuerpo?.especie !== "string" || !cuerpo.nombre.trim() || !cuerpo.especie.trim())
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Nombre y especie son obligatorios." } };
    try { return { estado: 201, cuerpo: await this.#perfiles.registrarMascota(idPropietario, cuerpo.nombre, cuerpo.especie) }; }
    catch (error) { return this.#error(error); }
  }
  async getMascota(idPropietario: string, idMascota: string): Promise<RespuestaPerfiles> {
    const mascota = await this.#perfiles.consultarMascotaPropia(idPropietario, idMascota);
    if (!mascota) return { estado: 404, cuerpo: { type: "about:blank", title: "No encontrado", status: 404, detail: "No se encontró la mascota." } };
    return { estado: 200, cuerpo: { id: mascota.id, nombre: mascota.nombre, especie: mascota.especie } };
  }
  async patchMascota(idPropietario: string, idMascota: string, cuerpo: { nombre?: unknown; especie?: unknown }): Promise<RespuestaPerfiles> {
    const nombre = cuerpo?.nombre;
    const especie = cuerpo?.especie;
    if ((nombre !== undefined && (typeof nombre !== "string" || !nombre.trim())) ||
        (especie !== undefined && (typeof especie !== "string" || !especie.trim())) ||
        (nombre === undefined && especie === undefined))
      return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "Indica un nombre o especie válidos para actualizar." } };
    try {
      const mascota = await this.#perfiles.actualizarMascotaPropia(idPropietario, idMascota, {
        ...(typeof nombre === "string" ? { nombre } : {}), ...(typeof especie === "string" ? { especie } : {}),
      });
      if (!mascota) return { estado: 404, cuerpo: { type: "about:blank", title: "No encontrado", status: 404, detail: "No se encontró la mascota." } };
      return { estado: 200, cuerpo: { id: mascota.id, nombre: mascota.nombre, especie: mascota.especie } };
    } catch (error) { return this.#error(error); }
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
