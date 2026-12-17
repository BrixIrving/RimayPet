import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import type { DatosRenovacion, LimitadorInicioSesion, RepositorioTokensRenovacion, RepositorioUsuarios, ResultadoRotacion } from "../aplicacion/ports.ts";
import { Usuario } from "../dominio/usuario.ts";

export class RepositorioUsuariosMemoria implements RepositorioUsuarios {
  #usuarios = new Map<string, Usuario>();
  guardar(usuario: Usuario, tx: ContextoTx): void {
    tx.alConfirmar(() => {
      if ([...this.#usuarios.values()].some((u) => u.correo.valor === usuario.correo.valor)) throw Object.assign(new Error("Correo duplicado"), { code: "23505" });
      this.#usuarios.set(usuario.id, usuario);
    });
  }
  buscarPorCorreo(correo: string): Usuario | null { return [...this.#usuarios.values()].find((u) => u.correo.valor === correo.toLowerCase()) ?? null; }
  buscarPorId(id: string): Usuario | null { return this.#usuarios.get(id) ?? null; }
  actualizarCorreo(id: string, correo: string, tx: ContextoTx): void {
    const previo = this.#usuarios.get(id);
    if (!previo) throw new Error("El usuario no existe.");
    tx.alConfirmar(() => {
      if ([...this.#usuarios.values()].some((u) => u.id !== id && u.correo.valor === correo.toLowerCase()))
        throw Object.assign(new Error("Correo duplicado"), { code: "23505" });
      this.#usuarios.set(id, new Usuario({ id, correo, hashContrasena: previo.hashContrasena, rol: previo.rol, creadoEn: previo.creadoEn }));
    });
  }
  actualizarContrasena(id: string, hashContrasena: string, tx: ContextoTx): void {
    const previo = this.#usuarios.get(id);
    if (!previo) throw new Error("El usuario no existe.");
    tx.alConfirmar(() => this.#usuarios.set(id, new Usuario({ id, correo: previo.correo.valor, hashContrasena, rol: previo.rol, creadoEn: previo.creadoEn })));
  }
}

interface RenovacionMemoria extends DatosRenovacion { revocado: boolean; }
export class RepositorioTokensRenovacionMemoria implements RepositorioTokensRenovacion {
  #tokens = new Map<string, RenovacionMemoria>();
  crear(datos: DatosRenovacion, tx: ContextoTx): void { tx.alConfirmar(() => this.#tokens.set(datos.hash, { ...datos, revocado: false })); }
  rotar(hashAnterior: string, nuevo: { hash: string; expiraEn: string }, ahora: string, tx: ContextoTx): ResultadoRotacion {
    const previo = this.#tokens.get(hashAnterior);
    if (!previo || Date.parse(previo.expiraEn) <= Date.parse(ahora)) return { estado: "invalido" };
    if (previo.revocado) {
      tx.alConfirmar(() => { for (const token of this.#tokens.values()) if (token.familia === previo.familia) token.revocado = true; });
      return { estado: "reutilizado" };
    }
    tx.alConfirmar(() => {
      previo.revocado = true;
      this.#tokens.set(nuevo.hash, { ...nuevo, familia: previo.familia, usuarioId: previo.usuarioId, revocado: false });
    });
    return { estado: "rotado", usuarioId: previo.usuarioId };
  }
  revocar(hash: string, _ahora: string, tx: ContextoTx): boolean {
    const token = this.#tokens.get(hash);
    if (!token) return false;
    tx.alConfirmar(() => { token.revocado = true; });
    return true;
  }
  revocarTokensDeUsuario(id: string, tx: ContextoTx): void {
    tx.alConfirmar(() => {
      for (const token of this.#tokens.values()) if (token.usuarioId === id) token.revocado = true;
    });
  }
}

export class LimitadorInicioSesionMemoria implements LimitadorInicioSesion {
  #ventanas = new Map<string, { inicio: number; intentos: number }>();
  #ventanaMs: number;
  constructor(ventanaMs = 15 * 60 * 1000) { this.#ventanaMs = ventanaMs; }
  registrarIntento(correo: string, ip: string, ahora: string): number {
    const clave = `${correo.toLowerCase()}|${ip}`;
    const actual = this.#ventanas.get(clave);
    if (!actual || Date.parse(ahora) - actual.inicio >= this.#ventanaMs) {
      this.#ventanas.set(clave, { inicio: Date.parse(ahora), intentos: 1 });
      return 1;
    }
    actual.intentos += 1;
    return actual.intentos;
  }
  reiniciar(correo: string, ip: string): void { this.#ventanas.delete(`${correo.toLowerCase()}|${ip}`); }
}
