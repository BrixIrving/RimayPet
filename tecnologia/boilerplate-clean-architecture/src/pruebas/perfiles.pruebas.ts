import { describe, test, expect } from "@jest/globals";
import { crearModuloPerfiles } from "../modulos/perfiles/index.ts";
import { RepositorioPerfilesMemoria } from "../modulos/perfiles/infraestructura/repositorio-perfiles-memoria.ts";

function sistema() {
  const repo = new RepositorioPerfilesMemoria();
  const perfiles = crearModuloPerfiles(() => "mascota-1", repo);
  return { repo, perfiles };
}

describe("Controlador y dominio de Perfiles", () => {
  test("CA-PER-01: POST de mascota crea una mascota del usuario autenticado", async () => {
    const { perfiles } = sistema();
    await perfiles.crearPropietario("ana", "Ana");
    const r = await perfiles.controlador.postMascota("ana", { nombre: "Canela", especie: "perro" });
    expect(r.estado).toBe(201);
    expect(r.cuerpo).toEqual({ id: "mascota-1" });
  });

  test("CA-PER-02: GET de mascotas lista solo las mascotas del propietario autenticado", async () => {
    let seq = 0;
    const repo = new RepositorioPerfilesMemoria();
    const perfiles = crearModuloPerfiles(() => `mascota-${++seq}`, repo);
    await perfiles.crearPropietario("ana", "Ana");
    await perfiles.crearPropietario("luis", "Luis");
    await perfiles.controlador.postMascota("ana", { nombre: "Canela", especie: "perro" });
    await perfiles.controlador.postMascota("luis", { nombre: "Mishi", especie: "gato" });

    const r = await perfiles.controlador.getMascotas("ana");
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toEqual({ mascotas: [{ id: "mascota-1", nombre: "Canela", especie: "perro" }] });
  });

  test("CA-PER-03: PUT de ubicación rechaza radios fuera de 0,5 a 20 km", async () => {
    const { perfiles } = sistema();
    await perfiles.crearPropietario("ana", "Ana");
    const r = await perfiles.controlador.putUbicacion("ana", { latitud: -13.16, longitud: -74.22, radioKm: 21 });
    expect(r.estado).toBe(422);
    expect(r.cuerpo).toMatchObject({ status: 422, title: "Datos no válidos" });
  });

  test("CA-PER-04: el dominio redondea ubicación a tres decimales", async () => {
    const { repo, perfiles } = sistema();
    await perfiles.crearPropietario("ana", "Ana");
    await perfiles.fijarUbicacionYRadio("ana", -13.1588, -74.2232, 3);
    const p = await repo.buscarPropietario("ana");
    expect(p?.latitud).toBe(-13.159);
    expect(p?.longitud).toBe(-74.223);
  });

  test("CA-PER-08: el dueño consulta y edita su nombre y avatar", async () => {
    const { perfiles } = sistema();
    await perfiles.crearPropietario("ana", "Ana");
    const actualizada = await perfiles.controlador.patchPerfil("ana", {
      nombre: "Ana Rimay",
      fotoUrl: "https://cdn.example.test/ana.webp",
    });
    expect(actualizada).toMatchObject({
      estado: 200,
      cuerpo: { id: "ana", nombre: "Ana Rimay", fotoUrl: "https://cdn.example.test/ana.webp" },
    });
    expect(await perfiles.controlador.getPerfil("ana")).toMatchObject({
      estado: 200,
      cuerpo: { nombre: "Ana Rimay", fotoUrl: "https://cdn.example.test/ana.webp", latitud: null, radioKm: 5 },
    });
    expect((await perfiles.controlador.patchPerfil("ana", { nombre: " ", fotoUrl: "javascript:alert(1)" })).estado).toBe(422);
  });

  test("CA-PER-09: la exploración expone mascotas y nombre público, no ubicación, y excluye las propias", async () => {
    let id = 0;
    const perfiles = crearModuloPerfiles(() => `m-${++id}`);
    await perfiles.crearPropietario("ana", "Ana");
    await perfiles.crearPropietario("luis", "Luis");
    await perfiles.controlador.postMascota("ana", { nombre: "Canela", especie: "perro" });
    await perfiles.controlador.postMascota("luis", { nombre: "Mishi", especie: "gato" });
    await perfiles.fijarUbicacionYRadio("luis", -13.1, -74.2, 4);

    const respuesta = await perfiles.controlador.getMascotasPublicas("ana");
    expect(respuesta).toMatchObject({
      estado: 200,
      cuerpo: { mascotas: [{ nombre: "Mishi", especie: "gato", idPropietario: "luis", nombrePropietario: "Luis" }] },
    });
    expect(JSON.stringify(respuesta.cuerpo)).not.toContain("latitud");
  });
});
