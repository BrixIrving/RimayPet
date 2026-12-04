import { CorreoInvalido } from "./errores.ts";

export class CorreoElectronico {
  readonly valor: string;
  constructor(valor: string) {
    const normalizado = valor.trim().toLowerCase();
    if (normalizado.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizado)) throw new CorreoInvalido("El correo no tiene un formato válido.");
    this.valor = normalizado;
  }
}
