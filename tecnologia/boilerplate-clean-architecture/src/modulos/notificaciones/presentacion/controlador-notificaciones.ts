import { z } from "zod";
import { RegistrarSuscripcionPush } from "../aplicacion/suscripciones.ts";

const esquemaSuscripcion = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({ p256dh: z.string().min(1).max(256), auth: z.string().min(1).max(256) }).strict(),
}).strict();

/** Controlador HTTP agnóstico de Express. */
export class ControladorNotificaciones {
  #registrar: RegistrarSuscripcionPush;
  constructor(registrar: RegistrarSuscripcionPush) { this.#registrar = registrar; }
  async putSuscripcion(idUsuario: string, cuerpo: unknown): Promise<{ estado: number; cuerpo?: unknown }> {
    const validado = esquemaSuscripcion.safeParse(cuerpo);
    if (!validado.success) return { estado: 422, cuerpo: { type: "about:blank", title: "Datos no válidos", status: 422, detail: "La suscripción Web Push no tiene un endpoint o claves válidos." } };
    await this.#registrar.ejecutar(idUsuario, validado.data);
    return { estado: 200, cuerpo: { estado: "actualizado" } };
  }
}
