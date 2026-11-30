import { describe, test, expect } from "@jest/globals";
import { crearAplicacion } from "../composicion.ts";
import { ReportarMascotaPerdida } from "../modulos/alertas/aplicacion/casos-de-uso.ts";
import { RepositorioReportesMemoria } from "../modulos/alertas/infraestructura/repositorio-reportes-memoria.ts";
import { UnidadDeTrabajoMemoria } from "../compartido/eventos/unidad-de-trabajo.ts";
import { BandejaMemoria } from "../compartido/eventos/bandeja-memoria.ts";

function escenario() {
  const app = crearAplicacion();
  app.perfiles.crearPropietario("ana", "Ana");
  const { id } = app.perfiles.registrarMascota("ana", "Canela", "perro");
  return { app, idMascota: id };
}
const datos = { latitud: -13.16, longitud: -74.22, radioKm: 3 };

describe("Casos de uso de Alertas", () => {
  test("reportar guarda el reporte y deja el evento en la bandeja de salida", async () => {
    const { app, idMascota } = escenario();
    const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    expect(r.estado).toBe(201);
    const pendientes = app.bandeja.pendientes(10);
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]!.evento.tipo).toBe("MascotaPerdidaReportada");
    expect(app.alertas.controlador.getEstado((r.cuerpo as { id: string }).id).estado).toBe(200);
  });

  test("un usuario no puede reportar la mascota de otro (403)", async () => {
    const { app, idMascota } = escenario();
    const r = await app.alertas.controlador.postAlerta("intruso", { idMascota, ...datos });
    expect(r.estado).toBe(403);
    expect(app.bandeja.pendientes(10)).toHaveLength(0);
  });

  test("datos inválidos responden 422 y no publican eventos", async () => {
    const { app, idMascota } = escenario();
    const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos, radioKm: 99 });
    expect(r.estado).toBe(422);
    expect(app.bandeja.pendientes(10)).toHaveLength(0);
  });

  test("atomicidad: si la transacción falla no quedan ni reporte ni evento", async () => {
    const bandeja = new BandejaMemoria();
    const uow = new UnidadDeTrabajoMemoria(bandeja);
    const repo = new RepositorioReportesMemoria();
    const caso = new ReportarMascotaPerdida({
      repositorio: {
        guardar: (rep, tx) => {
          repo.guardar(rep, tx);
          throw new Error("fallo al guardar");
        },
        buscarPorId: (id) => repo.buscarPorId(id),
      },
      mascotas: { obtenerMascota: () => ({ id: "m", nombre: "Canela", idPropietario: "ana" }) },
      uow,
      generarId: () => "id-1",
      ahora: () => "2026-11-02T00:00:00Z",
    });
    await expect(caso.ejecutar({ idPropietario: "ana", idMascota: "m", ...datos })).rejects.toThrow("fallo al guardar");
    expect(bandeja.todos()).toHaveLength(0);
    expect(repo.buscarPorId("id-1")).toBeNull();
  });

  test("solo el propietario actualiza el estado y se publica el cambio (HU17)", async () => {
    const { app, idMascota } = escenario();
    const id = ((await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos })).cuerpo as { id: string }).id;
    expect((await app.alertas.controlador.patchEstado("otro", id, { estado: "encontrada" })).estado).toBe(403);
    expect((await app.alertas.controlador.patchEstado("ana", id, { estado: "encontrada" })).estado).toBe(200);
    expect(app.bandeja.pendientes(10).some((x) => x.evento.tipo === "EstadoReporteCambiado")).toBe(true);
  });

  test("un reporte inexistente responde 404", () => {
    const { app } = escenario();
    expect(app.alertas.controlador.getEstado("no-existe").estado).toBe(404);
  });
});
