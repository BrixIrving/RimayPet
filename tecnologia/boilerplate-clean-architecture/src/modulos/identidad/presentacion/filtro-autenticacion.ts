import type { EmisorTokens } from "../aplicacion/ports.ts";
import type { Usuario } from "../dominio/usuario.ts";

export interface IdentidadAutenticada { usuarioId: string; rol: Usuario["rol"]; }
/** Filtro reutilizable. Devuelve identidad solo si firma, algoritmo, emisor y vencimiento son válidos. */
export class FiltroAutenticacion {
  #emisor: EmisorTokens;
  constructor(emisor: EmisorTokens) { this.#emisor = emisor; }
  async autenticar(cabecera: string | undefined): Promise<IdentidadAutenticada | null> {
    if (!cabecera?.startsWith("Bearer ")) return null;
    const token = cabecera.slice(7).trim();
    if (!token) return null;
    try { return await this.#emisor.verificar(token); }
    catch { return null; }
  }
}
