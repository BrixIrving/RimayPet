import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { crearAplicacion } from "../composicion.ts";
import { crearServidor } from "../api.ts";

async function conServidor(fn: (base: string, app: ReturnType<typeof crearAplicacion>) => Promise<void>) {
  const app = crearAplicacion(); const s = crearServidor(app);
  await new Promise<void>((ok) => s.listen(0, ok));
  try { await fn(`http://127.0.0.1:${(s.address() as AddressInfo).port}`, app); } finally { s.close(); }
}
test("las rutas de salud responden 200", async () => {
  await conServidor(async (base) => {
    assert.equal((await fetch(`${base}/health/live`)).status, 200);
    assert.equal((await fetch(`${base}/health/ready`)).status, 200);
  });
});
test("sin identidad la API rechaza el reporte (401) y con identidad lo crea (201)", async () => {
  await conServidor(async (base, app) => {
    app.perfiles.crearPropietario("ana", "Ana");
    const { id } = app.perfiles.registrarMascota("ana", "Canela", "perro");
    const cuerpo = JSON.stringify({ idMascota: id, latitud: -13.16, longitud: -74.22, radioKm: 3 });
    const h = { "content-type": "aplicacion/json" };
    assert.equal((await fetch(`${base}/api/v1/alerts`, { method: "POST", headers: h, body: cuerpo })).status, 401);
    const ok = await fetch(`${base}/api/v1/alerts`, { method: "POST", headers: { ...h, "x-user-id": "ana" }, body: cuerpo });
    assert.equal(ok.status, 201);
    const creado = (await ok.json()) as { id: string };
    assert.equal((await fetch(`${base}/api/v1/alerts/${creado.id}/status`)).status, 200);
  });
});
