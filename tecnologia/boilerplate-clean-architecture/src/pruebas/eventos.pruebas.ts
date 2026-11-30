import test from "node:test";
import assert from "node:assert/strict";
import { BandejaMemoria } from "../compartido/eventos/bandeja-memoria.ts";
import { Despachador } from "../compartido/eventos/despachador.ts";
import { crearEvento } from "../compartido/eventos/evento.ts";

test("el despachador entrega los eventos pendientes y los marca como procesados", async () => {
  const bandeja = new BandejaMemoria(); const d = new Despachador(bandeja); const vistos: string[] = [];
  d.suscribir("X", (e) => { vistos.push(e.id); });
  bandeja.agregar(crearEvento("X", {}, "e1", "t")); bandeja.agregar(crearEvento("X", {}, "e2", "t"));
  assert.equal(await d.despacharPendientes(), 2);
  assert.deepEqual(vistos, ["e1", "e2"]);
  assert.equal(bandeja.pendientes(10).length, 0);
});
test("reintenta ante fallos y pasa a fallidos tras 5 intentos", async () => {
  const bandeja = new BandejaMemoria(); const d = new Despachador(bandeja, 5);
  d.suscribir("X", () => { throw new Error("push caído"); });
  bandeja.agregar(crearEvento("X", {}, "e1", "t"));
  for (let i = 0; i < 4; i++) await d.despacharPendientes();
  assert.equal(bandeja.pendientes(10).length, 1);
  await d.despacharPendientes();
  assert.equal(bandeja.pendientes(10).length, 0);
  assert.equal(bandeja.fallidos().length, 1);
  assert.equal(bandeja.fallidos()[0]!.ultimoError, "push caído");
});
test("un evento sin suscriptores se da por procesado", async () => {
  const bandeja = new BandejaMemoria(); const d = new Despachador(bandeja);
  bandeja.agregar(crearEvento("SinSuscriptor", {}, "e1", "t"));
  assert.equal(await d.despacharPendientes(), 1);
});
