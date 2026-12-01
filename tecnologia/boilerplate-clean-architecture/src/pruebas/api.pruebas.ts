import { describe, test, expect } from "@jest/globals";
import request from "supertest";
import { crearAplicacion } from "../composicion.ts";
import { crearServidor } from "../api.ts";

describe("API HTTP de RimayPet", () => {
  test("EQ: las rutas de salud responden 200", async () => {
    const servidor = crearServidor(crearAplicacion());
    const live = await request(servidor).get("/health/live");
    const ready = await request(servidor).get("/health/ready");
    expect(live.status).toBe(200);
    expect(ready.status).toBe(200);
  });

  test("CA-ALE-01: una mascota del usuario puede reportarse por HTTP", async () => {
    const app = crearAplicacion();
    const servidor = crearServidor(app);
    await app.perfiles.crearPropietario("ana", "Ana");
    const { id } = await app.perfiles.registrarMascota("ana", "Canela", "perro");
    const cuerpo = { idMascota: id, latitud: -13.16, longitud: -74.22, radioKm: 3 };

    const sinIdentidad = await request(servidor).post("/api/v1/alerts").send(cuerpo);
    expect(sinIdentidad.status).toBe(401);

    const ok = await request(servidor).post("/api/v1/alerts").set("x-user-id", "ana").send(cuerpo);
    expect(ok.status).toBe(201);

    const estado = await request(servidor).get(`/api/v1/alerts/${(ok.body as { id: string }).id}/status`);
    expect(estado.status).toBe(200);
  });

  test("CA-PER-01 y CA-PER-03: la API registra mascotas y ubicación del dueño", async () => {
    const app = crearAplicacion();
    await app.perfiles.crearPropietario("ana", "Ana");
    const servidor = crearServidor(app);
    const mascota = await request(servidor).post("/api/v1/pets").set("x-user-id", "ana").send({ nombre: "Canela", especie: "perro" });
    expect(mascota.status).toBe(201);
    const ubicacion = await request(servidor).put("/api/v1/owners/me/location").set("x-user-id", "ana").send({ latitud: -13.1588, longitud: -74.2232, radioKm: 3 });
    expect(ubicacion.status).toBe(200);
    const invalida = await request(servidor).put("/api/v1/owners/me/location").set("x-user-id", "ana").send({ latitud: -13, longitud: -74, radioKm: 25 });
    expect(invalida.status).toBe(422);
  });
});


