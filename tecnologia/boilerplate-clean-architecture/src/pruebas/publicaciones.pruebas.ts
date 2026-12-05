import { describe, test, expect } from "@jest/globals";
import { CacheFeedMemoria } from "../modulos/publicaciones/infraestructura/cache-feed-memoria.ts";
import { Publicacion, codificarCursor, decodificarCursor } from "../modulos/publicaciones/dominio/publicacion.ts";
import { AlmacenR2 } from "../modulos/publicaciones/infraestructura/almacen-medios.ts";

describe("Publicaciones", () => {
  test("CA-PUB-06: cache-aside cuenta aciertos, fallos, invalida localmente y vence en treinta segundos", () => {
    let ahora = 1_000;
    const cache = new CacheFeedMemoria(30_000, () => ahora);
    expect(cache.obtener("lector:inicio:20")).toBeUndefined();
    const pagina = { publicaciones: [], siguienteCursor: null };
    cache.guardar("lector:inicio:20", pagina);
    expect(cache.obtener("lector:inicio:20")).toEqual(pagina);
    expect(cache.metricas()).toMatchObject({ aciertos: 1, fallos: 1 });
    cache.invalidarTodo();
    expect(cache.obtener("lector:inicio:20")).toBeUndefined();
    cache.guardar("lector:inicio:20", pagina);
    ahora += 30_000;
    expect(cache.obtener("lector:inicio:20")).toBeUndefined();
    expect(cache.metricas()).toMatchObject({ aciertos: 1, fallos: 3, invalidaciones: 1 });
  });

  test("CA-PUB-04 y CA-PUB-05: el cursor conserva id y fecha para keyset paging", () => {
    const cursor = { creadoEn: "2026-12-04T12:00:00.000Z", id: "publicacion-b" };
    expect(decodificarCursor(codificarCursor(cursor))).toEqual(cursor);
    expect(() => decodificarCursor("invalido")).toThrow("cursor");
  });

  test("CA-PUB-02: una publicación vacía o que supera los límites se rechaza", () => {
    expect(() => Publicacion.crear({ id: "p1", idMascota: "m1", idAutor: "u1", texto: " ", medios: [], creadoEn: "ahora" })).toThrow("texto o medios");
    expect(() => Publicacion.crear({ id: "p1", idMascota: "m1", idAutor: "u1", texto: "x".repeat(5001), medios: [], creadoEn: "ahora" })).toThrow("límites");
  });

  test("CA-PUB-01: R2 entrega una URL SigV4 de PUT limitada por tipo y tamaño", async () => {
    const almacen = new AlmacenR2({ endpoint: "https://cuenta.r2.cloudflarestorage.com", bucket: "rimaypet", accessKeyId: "acceso", secretAccessKey: "secreto", publicBaseUrl: "https://media.example.test", ahora: () => new Date("2026-12-04T12:00:00.000Z") });
    const subida = await almacen.crearUrlSubida("image/jpeg", 4096);
    const url = new URL(subida.url);
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(subida.headers).toEqual({ "content-type": "image/jpeg", "content-length": "4096" });
  });
});
