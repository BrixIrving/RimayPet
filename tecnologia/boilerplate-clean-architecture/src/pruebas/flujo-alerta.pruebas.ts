import { describe, test, expect } from "@jest/globals";
import { crearAplicacion } from "../composicion.ts";

async function mundo() {
  const app = crearAplicacion();
  const p = app.perfiles;
  await p.crearPropietario("ana", "Ana");
  await p.crearPropietario("luis", "Luis");
  await p.crearPropietario("rosa", "Rosa");
  await p.fijarUbicacionYRadio("ana", -13.1588, -74.2232, 3);
  await p.fijarUbicacionYRadio("luis", -13.16, -74.225, 5); // cerca
  await p.fijarUbicacionYRadio("rosa", -13.3, -74.4, 5); // lejos
  const { id } = await p.registrarMascota("ana", "Canela", "perro");
  return { app, idMascota: id };
}
const datos = { latitud: -13.1588, longitud: -74.2232, radioKm: 3 };

describe("Flujo completo de alerta de mascota perdida", () => {
  test("flujo completo: la alerta llega solo a usuarios dentro del radio y no al reportante (HU05)", async () => {
    const { app, idMascota } = await mundo();
    await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    await app.despachador.despacharPendientes();
    expect(app.push.enviados.map((e) => e.idUsuario)).toEqual(["luis"]);
  });

  test("el radio efectivo es el menor entre el del reporte y el del usuario", async () => {
    const { app, idMascota } = await mundo();
    app.perfiles.fijarUbicacionYRadio("luis", -13.16, -74.225, 0.5); // el usuario pide 0,5 km; está a unos 0,25 km
    await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    await app.despachador.despacharPendientes();
    expect(app.push.enviados).toHaveLength(1);

    app.perfiles.fijarUbicacionYRadio("luis", -13.18, -74.25, 0.5); // ahora está a más de 0,5 km
    await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    await app.despachador.despacharPendientes();
    expect(app.push.enviados).toHaveLength(1);
  });

  test("consumidor idempotente: una entrega repetida no duplica los envíos", async () => {
    const { app, idMascota } = await mundo();
    await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    const evento = app.bandeja.pendientes(1)[0]!.evento;
    await app.despachador.despacharPendientes();
    const antes = app.push.enviados.length;
    app.bandeja.agregar(evento); // el mismo evento llega de nuevo
    await app.despachador.despacharPendientes();
    expect(app.push.enviados).toHaveLength(antes);
  });

  test("si el servicio push falla, la API ya respondió y el evento se reintenta", async () => {
    const { app, idMascota } = await mundo();
    app.push.falloSimulado = true;
    const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
    expect(r.estado).toBe(201);
    await app.despachador.despacharPendientes();
    expect(app.bandeja.pendientes(10)).toHaveLength(1);
    app.push.falloSimulado = false;
    await app.despachador.despacharPendientes();
    expect(app.push.enviados).toHaveLength(1);
  });
});

