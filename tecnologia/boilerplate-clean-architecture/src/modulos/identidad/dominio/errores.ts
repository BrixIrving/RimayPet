export class ErrorDeIdentidad extends Error {
  constructor(mensaje: string) { super(mensaje); this.name = new.target.name; }
}
export class CorreoInvalido extends ErrorDeIdentidad {}
export class ContrasenaInvalida extends ErrorDeIdentidad {}
export class UsuarioDuplicado extends ErrorDeIdentidad {}
export class CredencialesInvalidas extends ErrorDeIdentidad {}
export class TokenRenovacionInvalido extends ErrorDeIdentidad {}
export class InicioSesionLimitado extends ErrorDeIdentidad {}
