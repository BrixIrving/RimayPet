import type { Usuario } from "../dominio/usuario.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export interface RepositorioUsuarios {
  guardar(usuario: Usuario, tx: ContextoTx): Promise<void> | void;
  actualizarCorreo(id: string, correo: string, tx: ContextoTx): Promise<void> | void;
  actualizarContrasena(id: string, hashContrasena: string, tx: ContextoTx): Promise<void> | void;
  buscarPorCorreo(correo: string): Promise<Usuario | null> | Usuario | null;
  buscarPorId(id: string): Promise<Usuario | null> | Usuario | null;
}
export interface DatosRenovacion { hash: string; familia: string; usuarioId: string; expiraEn: string; }
export type ResultadoRotacion = { estado: "rotado"; usuarioId: string } | { estado: "reutilizado" | "invalido" };
export interface RepositorioTokensRenovacion {
  crear(datos: DatosRenovacion, tx: ContextoTx): Promise<void> | void;
  rotar(hashAnterior: string, nuevo: { hash: string; expiraEn: string }, ahora: string, tx: ContextoTx): Promise<ResultadoRotacion> | ResultadoRotacion;
  revocar(hash: string, ahora: string, tx: ContextoTx): Promise<boolean> | boolean;
  revocarTokensDeUsuario(id: string, tx: ContextoTx): Promise<void> | void;
}
export interface Hasheador { crear(valor: string): Promise<string>; verificar(hash: string, valor: string): Promise<boolean>; }
export interface GestorTokensRenovacion { crear(): Promise<{ token: string; hash: string }>; hash(token: string): Promise<string>; }
export interface EmisorTokens {
  emitir(usuario: Usuario): Promise<string>;
  verificar(token: string): Promise<{ usuarioId: string; rol: Usuario["rol"] }>;
}
export interface LimitadorInicioSesion {
  registrarIntento(correo: string, ip: string, ahora: string): Promise<number> | number;
  reiniciar(correo: string, ip: string): Promise<void> | void;
}
