import test from "node:test";
import assert from "node:assert/strict";
import { crearAplicacion } from "../composicion.ts";
import { ReportarMascotaPerdida } from "../modulos/alertas/aplicacion/casos-de-uso.ts";
import { RepositorioReportesMemoria } from "../modulos/alertas/infraestructura/repositorio-reportes-memoria.ts";
import { ConsultaMascotasPerfiles } from "../modulos/alertas/infraestructura/consulta-mascotas-perfiles.ts";
import { UnidadDeTrabajoMemoria } from "../compartido/eventos/unidad-de-trabajo.ts";
import { BandejaMemoria } from "../compartido/eventos/bandeja-memoria.ts";

function escenario() {
  const app = crearAplicacion();
  app.perfiles.crearPropietario("ana", "Ana");
  const { id } = app.perfiles.registrarMascota("ana", "Canela", "perro");
  return { app, idMascota: id };
}
const datos = { latitud: -13.16, longitud: -74.22, radioKm: 3 };

test("reportar guarda el reporte y deja el evento en la bandeja de salida", async () => {
  const { app, idMascota } = escenario();
  const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  assert.equal(r.estado, 201);
  const pendientes = app.bandeja.pendientes(10);
  assert.equal(pendientes.length, 1);
  assert.equal(pendientes[0]!.evento.tipo, "MascotaPerdidaReportada");
  assert.equal(app.alertas.controlador.getEstado((r.cuerpo as any).id).estado, 200);
});
test("un usuario no puede reportar la mascota de otro (403)", async () => {
  const { app, idMascota } = escenario();
  const r = await app.alertas.controlador.postAlerta("intruso", { idMascota, ...datos });
  assert.equal(r.estado, 403);
  assert.equal(app.bandeja.pendientes(10).length, 0);
});
test("datos inválidos responden 422 y no publican eventos", async () => {
  const { app, idMascota } = escenario();
  const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos, radioKm: 99 });
  assert.equal(r.estado, 422);
  assert.equal(app.bandeja.pendientes(10).length, 0);
});
test("atomicidad: si la transacción falla no quedan ni reporte ni evento", async () => {
  const bandeja = new BandejaMemoria();
  const uow = new UnidadDeTrabajoMemoria(bandeja);
  const repo = new RepositorioReportesMemoria();
  const caso = new ReportarMascotaPerdida({
    repositorio: { guardar: (rep, tx) => { repo.guardar(rep, tx); throw new Error("fallo al guardar"); }, buscarPorId: (id) => repo.buscarPorId(id) },
    mascotas: { obtenerMascota: () => ({ id: "m", nombre: "Canela", idPropietario: "ana" }) },
    uow, generarId: () => "id-1", ahora: () => "2026-11-02T00:00:00Z",
  });
  await assert.rejects(() => caso.ejecutar({ idPropietario: "ana", idMascota: "m", ...datos }));
  assert.equal(bandeja.todos().length, 0);
  assert.equal(repo.buscarPorId("id-1"), null);
});
test("solo el propietario actualiza el estado y se publica el cambio (HU17)", async () => {
  const { app, idMascota } = escenario();
  const id = ((await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos })).cuerpo as any).id;
  assert.equal((await app.alertas.controlador.patchEstado("otro", id, { estado: "encontrada" })).estado, 403);
  assert.equal((await app.alertas.controlador.patchEstado("ana", id, { estado: "encontrada" })).estado, 200);
  assert.ok(app.bandeja.pendientes(10).some((x) => x.evento.tipo === "EstadoReporteCambiado"));
});
test("un reporte inexistente responde 404", () => {
  const { app } = escenario();
  assert.equal(app.alertas.controlador.getEstado("no-existe").estado, 404);
});
