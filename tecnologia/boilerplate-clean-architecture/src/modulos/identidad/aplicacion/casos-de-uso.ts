import { Contrasena } from "../dominio/contrasena.ts";
import { CorreoElectronico } from "../dominio/correo-electronico.ts";
import { CredencialesInvalidas, InicioSesionLimitado, TokenRenovacionInvalido, UsuarioDuplicado } from "../dominio/errores.ts";
import { Usuario } from "../dominio/usuario.ts";
import type { EmisorTokens, GestorTokensRenovacion, Hasheador, LimitadorInicioSesion, RepositorioTokensRenovacion, RepositorioUsuarios } from "./ports.ts";
import type { UnidadDeTrabajo } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { crearEvento } from "../../../compartido/eventos/evento.ts";

export interface DependenciasIdentidad {
  usuarios: RepositorioUsuarios; renovaciones: RepositorioTokensRenovacion; hasheador: Hasheador;
  gestorRenovacion: GestorTokensRenovacion; emisor: EmisorTokens; limitador: LimitadorInicioSesion;
  unidadDeTrabajo: UnidadDeTrabajo; generarId: () => string; ahora: () => string;
}

export class RegistrarUsuario {
  #d: DependenciasIdentidad;
  constructor(d: DependenciasIdentidad) { this.#d = d; }
  async ejecutar(dto: { correo: string; contrasena: string }): Promise<{ id: string; correo: string; rol: string }> {
    const correo = new CorreoElectronico(dto.correo);
    const contrasena = new Contrasena(dto.contrasena);
    if (await this.#d.usuarios.buscarPorCorreo(correo.valor)) throw new UsuarioDuplicado("El correo ya está registrado.");
    const usuario = new Usuario({ id: this.#d.generarId(), correo: correo.valor, hashContrasena: await this.#d.hasheador.crear(contrasena.valor), creadoEn: this.#d.ahora() });
    try {
      await this.#d.unidadDeTrabajo.ejecutar(async (tx) => {
        await this.#d.usuarios.guardar(usuario, tx);
        tx.publicar(crearEvento("UsuarioRegistrado", { idUsuario: usuario.id, correo: usuario.correo.valor, nombre: usuario.correo.valor.split("@")[0] }, this.#d.generarId(), this.#d.ahora()));
      });
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") throw new UsuarioDuplicado("El correo ya está registrado.");
      throw error;
    }
    return { id: usuario.id, correo: usuario.correo.valor, rol: usuario.rol };
  }
}

export class IniciarSesion {
  #d: DependenciasIdentidad;
  constructor(d: DependenciasIdentidad) { this.#d = d; }
  async ejecutar(dto: { correo: string; contrasena: string; ip: string }): Promise<{ accessToken: string; refreshToken: string }> {
    const correo = new CorreoElectronico(dto.correo).valor;
    const intentos = await this.#d.limitador.registrarIntento(correo, dto.ip, this.#d.ahora());
    if (intentos > 5) throw new InicioSesionLimitado("Demasiados intentos. Intenta nuevamente más tarde.");
    const usuario = await this.#d.usuarios.buscarPorCorreo(correo);
    if (!usuario || !await this.#d.hasheador.verificar(usuario.hashContrasena, dto.contrasena)) throw new CredencialesInvalidas("Correo o contraseña incorrectos.");
    await this.#d.limitador.reiniciar(correo, dto.ip);
    const renovacion = await this.#d.gestorRenovacion.crear();
    const ahora = new Date(this.#d.ahora());
    const expiraEn = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await this.#d.unidadDeTrabajo.ejecutar((tx) => this.#d.renovaciones.crear({ hash: renovacion.hash, familia: this.#d.generarId(), usuarioId: usuario.id, expiraEn }, tx));
    return { accessToken: await this.#d.emisor.emitir(usuario), refreshToken: renovacion.token };
  }
}

export class RenovarToken {
  #d: DependenciasIdentidad;
  constructor(d: DependenciasIdentidad) { this.#d = d; }
  async ejecutar(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    const anterior = await this.#d.gestorRenovacion.hash(token);
    const nuevo = await this.#d.gestorRenovacion.crear();
    const ahora = this.#d.ahora();
    const nuevoRegistro = { hash: nuevo.hash, expiraEn: new Date(Date.parse(ahora) + 7 * 24 * 60 * 60 * 1000).toISOString() };
    const resultado = await this.#d.unidadDeTrabajo.ejecutar((tx) => this.#d.renovaciones.rotar(anterior, nuevoRegistro, ahora, tx));
    if (resultado.estado !== "rotado") throw new TokenRenovacionInvalido("El token de renovación no es válido.");
    const usuario = await this.#d.usuarios.buscarPorId(resultado.usuarioId);
    if (!usuario) throw new TokenRenovacionInvalido("El token de renovación no es válido.");
    return { accessToken: await this.#d.emisor.emitir(usuario), refreshToken: nuevo.token };
  }
}

export class CerrarSesion {
  #d: DependenciasIdentidad;
  constructor(d: DependenciasIdentidad) { this.#d = d; }
  async ejecutar(token: string): Promise<void> {
    const hash = await this.#d.gestorRenovacion.hash(token);
    const revocado = await this.#d.unidadDeTrabajo.ejecutar((tx) => this.#d.renovaciones.revocar(hash, this.#d.ahora(), tx));
    if (!revocado) throw new TokenRenovacionInvalido("El token de renovación no es válido.");
  }
}

export class ConsultarUsuarioActual {
    #usuarios: RepositorioUsuarios;
    constructor(usuarios: RepositorioUsuarios) { this.#usuarios = usuarios; }
    async ejecutar(id: string) {
      const usuario = await this.#usuarios.buscarPorId(id);
      return usuario ? { id: usuario.id, correo: usuario.correo.valor, rol: usuario.rol } : null;
    }
}

export class CambiarCorreoUsuario {
    #d: DependenciasIdentidad;
    constructor(d: DependenciasIdentidad) { this.#d = d; }
    async ejecutar(id: string, correoActual: string, correoNuevo: string) {
      const usuario = await this.#d.usuarios.buscarPorId(id);
      if (!usuario || !await this.#d.hasheador.verificar(usuario.hashContrasena, correoActual))
        throw new CredencialesInvalidas("La contraseña actual no es correcta.");
      const correo = new CorreoElectronico(correoNuevo);
      const existente = await this.#d.usuarios.buscarPorCorreo(correo.valor);
      if (existente && existente.id !== id) throw new UsuarioDuplicado("El correo ya está registrado.");
      try {
        await this.#d.unidadDeTrabajo.ejecutar((tx) => this.#d.usuarios.actualizarCorreo(id, correo.valor, tx));
      } catch (error) {
        if ((error as { code?: string })?.code === "23505") throw new UsuarioDuplicado("El correo ya está registrado.");
        throw error;
      }
      return { id, correo: correo.valor };
    }
}

export class CambiarContrasenaUsuario {
    #d: DependenciasIdentidad;
    constructor(d: DependenciasIdentidad) { this.#d = d; }
    async ejecutar(id: string, actual: string, nueva: string): Promise<void> {
      const usuario = await this.#d.usuarios.buscarPorId(id);
      if (!usuario || !await this.#d.hasheador.verificar(usuario.hashContrasena, actual))
        throw new CredencialesInvalidas("La contraseña actual no es correcta.");
      const contrasena = new Contrasena(nueva);
      const hashContrasena = await this.#d.hasheador.crear(contrasena.valor);
      await this.#d.unidadDeTrabajo.ejecutar(async (tx) => {
        await this.#d.usuarios.actualizarContrasena(id, hashContrasena, tx);
        await this.#d.renovaciones.revocarTokensDeUsuario(id, tx);
      });
  }
}
