import { describe, test, expect } from "@jest/globals";
import { crearAplicacion } from "../composicion.ts";
import { ReportarMascotaPerdida } from "../modulos/alertas/aplicacion/casos-de-uso.ts";
import { RepositorioReportesMemoria } from "../modulos/alertas/infraestructura/repositorio-reportes-memoria.ts";
import { UnidadDeTrabajoMemoria } from "../compartido/eventos/unidad-de-trabajo.ts";
import { BandejaMemoria } from "../compartido/eventos/bandeja-memoria.ts";
import { RegistrarAvistamiento } from "../modulos/alertas/aplicacion/casos-de-uso.ts";
import { ReporteMascotaPerdida } from "../modulos/alertas/dominio/reporte.ts";
import { CacheEstadoMemoria } from "../modulos/alertas/infraestructura/cache-estado-memoria.ts";

async function escenario() {
  const app = crearAplicacion();
  await app.perfiles.crearPropietario("ana", "Ana");
  const { id } = await app.perfiles.registrarMascota("ana", "Canela", "perro");
  return { app, idMascota: id };
}
const datos = { latitud: -13.16, longitud: -74.22, radioKm: 3 };

describe("Casos de uso de Alertas", () => {
  test("reportar guarda el reporte y deja el evento en la bandeja de salida", async () => {
    const { app, idMascota } = await escenario();
    const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    expect(r.estado).toBe(201);
    const pendientes = app.bandeja.pendientes(10);
    expect(pendientes).toHaveLength(1);
    expect(pendientes[0]!.evento.tipo).toBe("MascotaPerdidaReportada");
    expect((await app.alertas.controlador.getEstado((r.cuerpo as { id: string }).id)).estado).toBe(200);
  });

  test("CA-ALE-06: una clave repetida devuelve el reporte existente sin repetir el evento", async () => {
    const { app, idMascota } = await escenario();
    const primera = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos }, "clave-ale-06");
    const segunda = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos }, "clave-ale-06");
    expect(primera.estado).toBe(201);
    expect(segunda.cuerpo).toEqual(primera.cuerpo);
    expect(app.bandeja.pendientes(10).filter((x) => x.evento.tipo === "MascotaPerdidaReportada")).toHaveLength(1);
  });

  test("CA-ALE-09: el estado público no devuelve descripción, propietario ni ubicación", async () => {
    const { app, idMascota } = await escenario();
    const reporte = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos, descripcion: "dato privado" });
    const estado = await app.alertas.controlador.getEstado((reporte.cuerpo as { id: string }).id);
    expect(Object.keys(estado.cuerpo as object).sort()).toEqual(["estado", "id", "nombreMascota"]);
    expect(JSON.stringify(estado.cuerpo)).not.toMatch(/privado|ana|latitud|longitud/i);
  });

  test("CA-ALE-10: cambiar el estado invalida la copia local del estado público", async () => {
    const { app, idMascota } = await escenario();
    const reporte = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    const id = (reporte.cuerpo as { id: string }).id;
    await app.alertas.controlador.getEstado(id);
    expect((await app.alertas.controlador.getEstado(id)).cuerpo).toMatchObject({ estado: "perdida" });
    expect(app.alertas.cacheEstado.metricas().aciertos).toBe(1);
    expect((await app.alertas.controlador.patchEstado("ana", id, { estado: "encontrada" })).estado).toBe(200);
    expect((await app.alertas.controlador.getEstado(id)).cuerpo).toMatchObject({ estado: "encontrada" });
    expect(app.alertas.cacheEstado.metricas().invalidaciones).toBe(1);
  });

  test("CA-ALE-10: el estado público vence a los quince segundos", () => {
    let ahora = 0;
    const cache = new CacheEstadoMemoria(15_000, () => ahora);
    cache.guardar({ id: "r1", nombreMascota: "Luna", estado: "perdida" });
    expect(cache.obtener("r1")?.estado).toBe("perdida");
    ahora = 15_000;
    expect(cache.obtener("r1")).toBeUndefined();
    expect(cache.metricas()).toMatchObject({ aciertos: 1, fallos: 1 });
  });

  test("un usuario no puede reportar la mascota de otro (403)", async () => {
    const { app, idMascota } = await escenario();
    const r = await app.alertas.controlador.postAlerta("intruso", { idMascota, ...datos });
    expect(r.estado).toBe(403);
    expect(app.bandeja.pendientes(10)).toHaveLength(0);
  });

  test("datos inválidos responden 422 y no publican eventos", async () => {
    const { app, idMascota } = await escenario();
    const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos, radioKm: 99 });
    expect(r.estado).toBe(422);
    expect(app.bandeja.pendientes(10)).toHaveLength(0);
  });

  test("CA-ALE-04: si la transacción falla no quedan ni reporte ni evento", async () => {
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
    const { app, idMascota } = await escenario();
    const id = ((await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos })).cuerpo as { id: string }).id;
    expect((await app.alertas.controlador.patchEstado("otro", id, { estado: "encontrada" })).estado).toBe(403);
    expect((await app.alertas.controlador.patchEstado("ana", id, { estado: "encontrada" })).estado).toBe(200);
    expect(app.bandeja.pendientes(10).some((x) => x.evento.tipo === "EstadoReporteCambiado")).toBe(true);
  });

  test("un reporte inexistente responde 404", async () => {
    const { app } = await escenario();
    expect((await app.alertas.controlador.getEstado("no-existe")).estado).toBe(404);
  });

  test("CA-ALE-08: RegistrarAvistamiento guarda ubicación y publica el evento", async () => {
    const bandeja = new BandejaMemoria();
    const uow = new UnidadDeTrabajoMemoria(bandeja);
    const reporte = ReporteMascotaPerdida.crear({ id: "reporte-1", idMascota: "m", idPropietario: "ana", nombreMascota: "Canela", latitud: -13.16, longitud: -74.22 });
    const repositorio = {
      guardar: () => undefined,
      buscarPorId: (id: string) => id === reporte.id ? reporte : null,
      registrarAvistamiento: (_d: unknown, tx: import("../compartido/eventos/unidad-de-trabajo.ts").ContextoTx) => { tx.alConfirmar(() => undefined); },
    };
    const caso = new RegistrarAvistamiento({ repositorio, mascotas: { obtenerMascota: () => null }, uow, generarId: () => "nuevo-id", ahora: () => "2026-11-02T00:00:00Z" });
    await expect(caso.ejecutar({ idReporte: "reporte-1", idUsuario: "luis", latitud: -13.15, longitud: -74.21 })).resolves.toEqual({ id: "nuevo-id" });
    expect(bandeja.pendientes(10)[0]?.evento.tipo).toBe("AvistamientoRegistrado");
  });

  test("CA-ALE-08: RegistrarAvistamiento rechaza reporte inexistente y ubicación inválida", async () => {
    const bandeja = new BandejaMemoria();
    const caso = new RegistrarAvistamiento({
      repositorio: { guardar: () => undefined, buscarPorId: () => null },
      mascotas: { obtenerMascota: () => null }, uow: new UnidadDeTrabajoMemoria(bandeja),
      generarId: () => "nuevo-id", ahora: () => "2026-11-02T00:00:00Z",
    });
    await expect(caso.ejecutar({ idReporte: "ausente", idUsuario: "luis", latitud: 0, longitud: 0 })).rejects.toThrow("existe el reporte");
    expect(bandeja.pendientes(10)).toHaveLength(0);

    const existente = ReporteMascotaPerdida.crear({ id: "reporte-1", idMascota: "m", idPropietario: "ana", nombreMascota: "Canela", latitud: 0, longitud: 0 });
    const casoUbicacionInvalida = new RegistrarAvistamiento({
      repositorio: { guardar: () => undefined, buscarPorId: () => existente, registrarAvistamiento: () => undefined },
      mascotas: { obtenerMascota: () => null }, uow: new UnidadDeTrabajoMemoria(bandeja),
      generarId: () => "nuevo-id", ahora: () => "2026-11-02T00:00:00Z",
    });
    await expect(casoUbicacionInvalida.ejecutar({ idReporte: "reporte-1", idUsuario: "luis", latitud: 91, longitud: 0 })).rejects.toThrow("latitud");
    expect(bandeja.pendientes(10)).toHaveLength(0);
  });
});


