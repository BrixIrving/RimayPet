import { describe, expect, test } from "@jest/globals";
import {
  Conversacion,
  Mensaje,
  codificarCursorMensajes,
  decodificarCursorMensajes,
} from "../modulos/mensajeria/dominio/mensaje.ts";

describe("Dominio de mensajería", () => {
  test("CA-SOC-05: normaliza participantes, restaura y actualiza conversaciones", () => {
    const conversacion = Conversacion.crear("usuario-b", "usuario-a", "2026-01-02T00:00:00.000Z", "conv-1");
    expect(conversacion.participanteA).toBe("usuario-a");
    expect(conversacion.participanteB).toBe("usuario-b");
    expect(conversacion.conActualizacion("2026-01-03T00:00:00.000Z").actualizadoEn).toBe("2026-01-03T00:00:00.000Z");
    expect(Conversacion.restaurar({
      id: conversacion.id,
      participanteA: conversacion.participanteA,
      participanteB: conversacion.participanteB,
      creadoEn: conversacion.creadoEn,
      actualizadoEn: conversacion.actualizadoEn,
    })).toEqual(conversacion);
  });

  test("CA-SOC-05: conserva mensajes válidos y rechaza contenido vacío o demasiado largo", () => {
    const mensaje = Mensaje.crear({
      id: "mensaje-1",
      idConversacion: "conv-1",
      idRemitente: "usuario-a",
      contenido: "  Hola  ",
      creadoEn: "2026-01-02T00:00:00.000Z",
    });
    expect(mensaje.dto().contenido).toBe("Hola");
    expect(Mensaje.restaurar(mensaje.dto()).id).toBe("mensaje-1");
    expect(() => Mensaje.crear({ ...mensaje.dto(), contenido: "  " })).toThrow(/entre 1 y 2000/);
    expect(() => Mensaje.crear({ ...mensaje.dto(), contenido: "x".repeat(2001) })).toThrow(/entre 1 y 2000/);
  });

  test("CA-SOC-05: codifica cursores y rechaza cursores corruptos o incompletos", () => {
    const cursor = { creadoEn: "2026-01-02T00:00:00.000Z", id: "mensaje-1" };
    expect(decodificarCursorMensajes(codificarCursorMensajes(cursor))).toEqual(cursor);
    expect(() => decodificarCursorMensajes("no-json")).toThrow("El cursor de mensajes no es válido.");
    expect(() => decodificarCursorMensajes(Buffer.from(JSON.stringify({ creadoEn: "fecha", id: "m" })).toString("base64url")))
      .toThrow("El cursor de mensajes no es válido.");
    expect(() => decodificarCursorMensajes(Buffer.from(JSON.stringify({ creadoEn: cursor.creadoEn, id: "" })).toString("base64url")))
      .toThrow("El cursor de mensajes no es válido.");
  });
});
