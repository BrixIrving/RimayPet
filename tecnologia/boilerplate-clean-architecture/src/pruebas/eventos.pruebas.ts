import { describe, test, expect } from "@jest/globals";
import { BandejaMemoria } from "../compartido/eventos/bandeja-memoria.ts";
import { Despachador } from "../compartido/eventos/despachador.ts";
import { crearEvento } from "../compartido/eventos/evento.ts";

describe("Eventos y bandeja de salida", () => {
  test("el despachador entrega los eventos pendientes y los marca como procesados", async () => {
    const bandeja = new BandejaMemoria();
    const d = new Despachador(bandeja);
    const vistos: string[] = [];
    d.suscribir("X", (e) => {
      vistos.push(e.id);
    });
    bandeja.agregar(crearEvento("X", {}, "e1", "t"));
    bandeja.agregar(crearEvento("X", {}, "e2", "t"));
    expect(await d.despacharPendientes()).toBe(2);
    expect(vistos).toEqual(["e1", "e2"]);
    expect(bandeja.pendientes(10)).toHaveLength(0);
  });

  test("reintenta ante fallos y pasa a fallidos tras 5 intentos", async () => {
    const bandeja = new BandejaMemoria();
    const d = new Despachador(bandeja, 5);
    d.suscribir("X", () => {
      throw new Error("push caído");
    });
    bandeja.agregar(crearEvento("X", {}, "e1", "t"));
    for (let i = 0; i < 4; i++) await d.despacharPendientes();
    expect(bandeja.pendientes(10)).toHaveLength(1);
    await d.despacharPendientes();
    expect(bandeja.pendientes(10)).toHaveLength(0);
    expect(bandeja.fallidos()).toHaveLength(1);
    expect(bandeja.fallidos()[0]!.ultimoError).toBe("push caído");
  });

  test("un evento sin suscriptores se da por procesado", async () => {
    const bandeja = new BandejaMemoria();
    const d = new Despachador(bandeja);
    bandeja.agregar(crearEvento("SinSuscriptor", {}, "e1", "t"));
    expect(await d.despacharPendientes()).toBe(1);
  });
});
