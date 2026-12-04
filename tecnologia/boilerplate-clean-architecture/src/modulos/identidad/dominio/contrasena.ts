import { ContrasenaInvalida } from "./errores.ts";

export class Contrasena {
  readonly valor: string;
  constructor(valor: string) {
    if (typeof valor !== "string" || valor.length < 10) throw new ContrasenaInvalida("La contraseña debe tener al menos 10 caracteres.");
    this.valor = valor;
  }
}
