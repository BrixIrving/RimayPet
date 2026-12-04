import type { RepositorioSuscripcionesPush, SuscripcionPushDto } from "./ports.ts";

export class RegistrarSuscripcionPush {
  #repositorio: RepositorioSuscripcionesPush;
  constructor(repositorio: RepositorioSuscripcionesPush) { this.#repositorio = repositorio; }
  async ejecutar(idUsuario: string, suscripcion: SuscripcionPushDto): Promise<void> {
    await this.#repositorio.guardar(idUsuario, suscripcion);
  }
}
