import test from "node:test";
import assert from "node:assert/strict";
import { crearAplicacion } from "../composicion.ts";

function mundo() {
  const app = crearAplicacion(); const p = app.perfiles;
  p.crearPropietario("ana", "Ana"); p.crearPropietario("luis", "Luis"); p.crearPropietario("rosa", "Rosa");
  p.fijarUbicacionYRadio("ana", -13.1588, -74.2232, 3);
  p.fijarUbicacionYRadio("luis", -13.1600, -74.2250, 5);   // cerca
  p.fijarUbicacionYRadio("rosa", -13.30, -74.40, 5);        // lejos
  const { id } = p.registrarMascota("ana", "Canela", "perro");
  return { app, idMascota: id };
}
const datos = { latitud: -13.1588, longitud: -74.2232, radioKm: 3 };

test("flujo completo: la alerta llega solo a usuarios dentro del radio y no al reportante (HU05)", async () => {
  const { app, idMascota } = mundo();
  await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  await app.despachador.despacharPendientes();
  assert.deepEqual(app.push.enviados.map((e) => e.idUsuario), ["luis"]);
});
test("el radio efectivo es el menor entre el del reporte y el del usuario", async () => {
  const { app, idMascota } = mundo();
  app.perfiles.fijarUbicacionYRadio("luis", -13.1600, -74.2250, 0.5); // el usuario pide 0,5 km; está a unos 0,25 km
  await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  await app.despachador.despacharPendientes();
  assert.equal(app.push.enviados.length, 1);
  app.perfiles.fijarUbicacionYRadio("luis", -13.18, -74.25, 0.5); // ahora está a más de 0,5 km
  await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  await app.despachador.despacharPendientes();
  assert.equal(app.push.enviados.length, 1);
});
test("consumidor idempotente: una entrega repetida no duplica los envíos", async () => {
  const { app, idMascota } = mundo();
  await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  const evento = app.bandeja.pendientes(1)[0]!.evento;
  await app.despachador.despacharPendientes();
  const antes = app.push.enviados.length;
  app.bandeja.agregar(evento); // el mismo evento llega de nuevo
  await app.despachador.despacharPendientes();
  assert.equal(app.push.enviados.length, antes);
});
test("si el servicio push falla, la API ya respondió y el evento se reintenta", async () => {
  const { app, idMascota } = mundo();
  app.push.falloSimulado = true;
  const r = await app.alertas.controlador.postAlerta("ana", { idMascota, ...datos });
  assert.equal(r.estado, 201);
  await app.despachador.despacharPendientes();
  assert.equal(app.bandeja.pendientes(10).length, 1);
  app.push.falloSimulado = false;
  await app.despachador.despacharPendientes();
  assert.equal(app.push.enviados.length, 1);
});
