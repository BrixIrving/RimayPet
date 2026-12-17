import type { MensajeDto } from "../dominio/mensaje.ts";

export type ReceptorMensaje = (mensaje: MensajeDto) => void;

export class RegistroConexionesMensajeria {
  #receptores = new Map<string, Set<ReceptorMensaje>>();
  suscribir(idUsuario: string, receptor: ReceptorMensaje): () => void {
    const receptores = this.#receptores.get(idUsuario) ?? new Set<ReceptorMensaje>();
    receptores.add(receptor);
    this.#receptores.set(idUsuario, receptores);
    return () => {
      receptores.delete(receptor);
      if (receptores.size === 0) this.#receptores.delete(idUsuario);
    };
  }
  publicar(idUsuario: string, mensaje: MensajeDto): void {
    for (const receptor of this.#receptores.get(idUsuario) ?? []) receptor(mensaje);
  }
}
