import { describe, test, expect } from "@jest/globals";
import { ProcesarMascotaPerdidaReportada } from "../modulos/notificaciones/aplicacion/casos-de-uso.ts";
import { ServicioPushSimulado } from "../modulos/notificaciones/infraestructura/servicio-push-simulado.ts";
import { crearEvento } from "../compartido/eventos/evento.ts";

describe("Notificaciones", () => {
  test("CA-NOT-02: envía avisos a los usuarios del radio y excluye al reportante", async () => {
    const push = new ServicioPushSimulado();
    const caso = new ProcesarMascotaPerdidaReportada(push, { enRadio: () => ["reportante", "vecina"] }, { yaProcesado: () => false, marcar: () => undefined });
    const evento = crearEvento("MascotaPerdidaReportada", { idPropietario: "reportante", nombreMascota: "Luna", latitud: -13.16, longitud: -74.22, radioKm: 5 }, "evento-1", "ahora");
    expect(await caso.ejecutar(evento)).toBe(1);
    expect(push.enviados.map((aviso) => aviso.idUsuario)).toEqual(["vecina"]);
  });

  test("CA-NOT-03: un evento repetido no repite la llamada al servicio push", async () => {
    const vistos = new Set<string>();
    const push = new ServicioPushSimulado();
    const caso = new ProcesarMascotaPerdidaReportada(push, { enRadio: () => ["vecina"] }, {
      yaProcesado: async (consumidor, idEvento) => vistos.has(`${consumidor}:${idEvento}`),
      marcar: async (consumidor, idEvento) => { vistos.add(`${consumidor}:${idEvento}`); },
    });
    const evento = crearEvento("MascotaPerdidaReportada", { idPropietario: "reportante", nombreMascota: "Luna", latitud: -13.16, longitud: -74.22, radioKm: 5 }, "evento-duplicado", "ahora");
    expect(await caso.ejecutar(evento)).toBe(1);
    expect(await caso.ejecutar(evento)).toBe(0);
    expect(push.enviados).toHaveLength(1);
  });

  test("CA-NOT-04: el simulador permite configurar fallos del servicio push", async () => {
    const push = new ServicioPushSimulado(true);
    await expect(push.enviar("vecina", "Título", "Mensaje")).rejects.toThrow("Servicio push no disponible");
    expect(push.enviados).toHaveLength(0);
  });
});
