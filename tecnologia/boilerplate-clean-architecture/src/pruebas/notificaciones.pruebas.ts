import { describe, test, expect, jest } from "@jest/globals";
import { ProcesarMascotaPerdidaReportada } from "../modulos/notificaciones/aplicacion/casos-de-uso.ts";
import { ServicioPushSimulado } from "../modulos/notificaciones/infraestructura/servicio-push-simulado.ts";
import { ServicioWebPush } from "../modulos/notificaciones/infraestructura/servicio-web-push.ts";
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

  test("CA-NOT-02: ServicioWebPush envía el payload con VAPID a cada suscripción activa", async () => {
    const suscripcion = { endpoint: "https://push.example.test/1", keys: { p256dh: "p256dh", auth: "auth" } };
    const repo = { guardar: async () => undefined, listar: async () => [suscripcion], eliminar: async () => undefined };
    const enviar = jest.fn(async (_suscripcion: unknown, _payload: string, _opciones: unknown) => undefined);
    const servicio = new ServicioWebPush(repo, { publica: "publica", privada: "privada", sujeto: "mailto:test@example.com" }, { sendNotification: enviar });
    await servicio.enviar("vecina", "Mascota perdida", "Luna está perdida");
    expect(enviar).toHaveBeenCalledWith(suscripcion, JSON.stringify({ title: "Mascota perdida", body: "Luna está perdida" }), {
      vapidDetails: { subject: "mailto:test@example.com", publicKey: "publica", privateKey: "privada" },
    });
  });

  test("CA-NOT-04: ServicioWebPush elimina endpoints expirados y propaga errores temporales", async () => {
    const suscripcion = { endpoint: "https://push.example.test/expired", keys: { p256dh: "p256dh", auth: "auth" } };
    const eliminados: string[] = [];
    const repo = { guardar: async () => undefined, listar: async () => [suscripcion], eliminar: async (endpoint: string) => { eliminados.push(endpoint); } };
    const gone = Object.assign(new Error("expired"), { statusCode: 410 });
    const expirado = new ServicioWebPush(repo, { publica: "pub", privada: "priv", sujeto: "mailto:test@example.com" }, { sendNotification: async () => { throw gone; } });
    await expect(expirado.enviar("vecina", "t", "c")).resolves.toBeUndefined();
    expect(eliminados).toEqual([suscripcion.endpoint]);

    const noDisponible = Object.assign(new Error("temporary"), { statusCode: 503 });
    const temporal = new ServicioWebPush(repo, { publica: "pub", privada: "priv", sujeto: "mailto:test@example.com" }, { sendNotification: async () => { throw noDisponible; } });
    await expect(temporal.enviar("vecina", "t", "c")).rejects.toBe(noDisponible);
  });
});
