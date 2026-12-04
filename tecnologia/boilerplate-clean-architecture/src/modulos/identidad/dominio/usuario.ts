import { CorreoElectronico } from "./correo-electronico.ts";

export type RolUsuario = "usuario" | "moderador" | "administrador";
export interface DatosUsuario { id: string; correo: string; hashContrasena: string; rol?: RolUsuario; creadoEn?: string; }

export class Usuario {
  readonly id: string;
  readonly correo: CorreoElectronico;
  readonly hashContrasena: string;
  readonly rol: RolUsuario;
  readonly creadoEn: string;
  constructor(datos: DatosUsuario) {
    this.id = datos.id;
    this.correo = new CorreoElectronico(datos.correo);
    this.hashContrasena = datos.hashContrasena;
    this.rol = datos.rol ?? "usuario";
    this.creadoEn = datos.creadoEn ?? new Date().toISOString();
  }
}
