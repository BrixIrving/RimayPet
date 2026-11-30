import { describe, test, expect } from "@jest/globals";
import request from "supertest";
import { crearAplicacion } from "../composicion.ts";
import { crearServidor } from "../api.ts";

describe("API HTTP de RimayPet", () => {
  test("las rutas de salud responden 200", async () => {
    const servidor = crearServidor(crearAplicacion());
    const live = await request(servidor).get("/health/live");
    const ready = await request(servidor).get("/health/ready");
    expect(live.status).toBe(200);
    expect(ready.status).toBe(200);
  });

  test("sin identidad la API rechaza el reporte (401) y con identidad lo crea (201)", async () => {
    const app = crearAplicacion();
    const servidor = crearServidor(app);
    app.perfiles.crearPropietario("ana", "Ana");
    const { id } = app.perfiles.registrarMascota("ana", "Canela", "perro");
    const cuerpo = { idMascota: id, latitud: -13.16, longitud: -74.22, radioKm: 3 };

    const sinIdentidad = await request(servidor).post("/api/v1/alerts").send(cuerpo);
    expect(sinIdentidad.status).toBe(401);

    const ok = await request(servidor).post("/api/v1/alerts").set("x-user-id", "ana").send(cuerpo);
    expect(ok.status).toBe(201);

    const estado = await request(servidor).get(`/api/v1/alerts/${(ok.body as { id: string }).id}/status`);
    expect(estado.status).toBe(200);
  });
});
