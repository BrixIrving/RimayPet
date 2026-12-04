import { z } from "zod";
import { CredencialesInvalidas, ErrorDeIdentidad, InicioSesionLimitado, TokenRenovacionInvalido, UsuarioDuplicado } from "../dominio/errores.ts";
import type { CerrarSesion, IniciarSesion, RegistrarUsuario, RenovarToken } from "../aplicacion/casos-de-uso.ts";

const esquemaCredenciales = z.object({ correo: z.string().email().max(254), contrasena: z.string().min(1) }).strict();
const esquemaRegistro = z.object({ correo: z.string().email().max(254), contrasena: z.string().min(10) }).strict();
const esquemaRefresh = z.object({ refreshToken: z.string().min(32) }).strict();
export interface RespuestaIdentidad { estado: number; cuerpo?: unknown; }

/** Presentación agnóstica de Express/HTTP para los endpoints de Identidad. */
export class ControladorIdentidad {
  #registrar: RegistrarUsuario;
  #iniciar: IniciarSesion;
  #renovar: RenovarToken;
  #cerrar: CerrarSesion;
  constructor(registrar: RegistrarUsuario, iniciar: IniciarSesion, renovar: RenovarToken, cerrar: CerrarSesion) {
    this.#registrar = registrar; this.#iniciar = iniciar; this.#renovar = renovar; this.#cerrar = cerrar;
  }
  async postRegistro(cuerpo: unknown): Promise<RespuestaIdentidad> {
    const validado = esquemaRegistro.safeParse(cuerpo);
    if (!validado.success) return this.#problema(422, "Datos no válidos", "Correo o contraseña no cumplen el formato requerido.");
    try { return { estado: 201, cuerpo: await this.#registrar.ejecutar(validado.data) }; }
    catch (error) { return this.#error(error); }
  }
  async postLogin(cuerpo: unknown, ip: string): Promise<RespuestaIdentidad> {
    const validado = esquemaCredenciales.safeParse(cuerpo);
    if (!validado.success) return this.#problema(422, "Datos no válidos", "Correo o contraseña no cumplen el formato requerido.");
    try { return { estado: 200, cuerpo: await this.#iniciar.ejecutar({ ...validado.data, ip }) }; }
    catch (error) { return this.#error(error); }
  }
  async postRefresh(cuerpo: unknown): Promise<RespuestaIdentidad> {
    const validado = esquemaRefresh.safeParse(cuerpo);
    if (!validado.success) return this.#problema(401, "No autenticado", "El token de renovación no es válido.");
    try { return { estado: 200, cuerpo: await this.#renovar.ejecutar(validado.data.refreshToken) }; }
    catch (error) { return this.#error(error); }
  }
  async postLogout(cuerpo: unknown): Promise<RespuestaIdentidad> {
    const validado = esquemaRefresh.safeParse(cuerpo);
    if (!validado.success) return this.#problema(401, "No autenticado", "El token de renovación no es válido.");
    try { await this.#cerrar.ejecutar(validado.data.refreshToken); return { estado: 204 }; }
    catch (error) { return this.#error(error); }
  }
  #problema(status: number, title: string, detail: string): RespuestaIdentidad {
    return { estado: status, cuerpo: { type: "about:blank", title, status, detail } };
  }
  #error(error: unknown): RespuestaIdentidad {
    if (error instanceof UsuarioDuplicado) return this.#problema(409, "Conflicto", error.message);
    if (error instanceof CredencialesInvalidas || error instanceof TokenRenovacionInvalido) return this.#problema(401, "No autenticado", error.message);
    if (error instanceof InicioSesionLimitado) return this.#problema(429, "Demasiadas solicitudes", error.message);
    if (error instanceof ErrorDeIdentidad) return this.#problema(422, "Datos no válidos", error.message);
    return this.#problema(500, "Error interno", "Ocurrió un error inesperado.");
  }
}
