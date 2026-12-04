import type { EventoDominio } from "../../../compartido/eventos/evento.ts";
import type { RegistroProcesados } from "../../../compartido/eventos/idempotencia.ts";

export interface ServicioPush { enviar(idUsuario: string, titulo: string, cuerpo: string): Promise<void>; }
export interface Destinatarios { enRadio(latitud: number, longitud: number, radioKm: number): Promise<string[]> | string[]; }

/** HU05: avisar a los usuarios cercanos. Es idempotente: un evento repetido no genera envíos duplicados. */
export class ProcesarMascotaPerdidaReportada {
  #push: ServicioPush; #destinatarios: Destinatarios; #procesados: RegistroProcesados;
  constructor(push: ServicioPush, destinatarios: Destinatarios, procesados: RegistroProcesados) {
    this.#push = push; this.#destinatarios = destinatarios; this.#procesados = procesados;
  }
  async ejecutar(evento: EventoDominio): Promise<number> {
    if (await this.#procesados.yaProcesado("notificaciones", evento.id)) return 0;
    const d = evento.datos as { idPropietario: string; nombreMascota: string; latitud: number; longitud: number; radioKm: number };
    const ids = (await this.#destinatarios.enRadio(d.latitud, d.longitud, d.radioKm)).filter((id) => id !== d.idPropietario);
    for (const id of ids) await this.#push.enviar(id, "Mascota perdida cerca de ti", `${d.nombreMascota} se perdió en tu zona.`);
    await this.#procesados.marcar("notificaciones", evento.id);
    return ids.length;
  }
}
