import { afterEach, describe, expect, test } from "@jest/globals";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import {
  crearRespaldo,
  leerConfiguracionRespaldo,
  verificarRpo,
} from "../../scripts/servicio-respaldo.mjs";

const directorios: string[] = [];
const logger = { error: () => undefined };

async function crearDirectorioTemporal(): Promise<string> {
  const directorio = await mkdtemp(join(tmpdir(), "rimaypet-respaldo-"));
  directorios.push(directorio);
  return directorio;
}

afterEach(async () => {
  await Promise.all(directorios.splice(0).map((directorio) => rm(directorio, { recursive: true, force: true })));
});

describe("Servicio de respaldos", () => {
  test("EQ-06: genera el dump local y verifica manifiesto, tamaño y RPO", async () => {
    const directorio = await crearDirectorioTemporal();
    const configuracion = leerConfiguracionRespaldo({
      BACKUP_MODE: "local",
      BACKUP_DIR: directorio,
      DATABASE_URL: "postgres://rimaypet:secreto@postgres:5432/rimaypet",
    });
    const ahora = new Date("2026-12-17T18:00:00.000Z");
    const manifiesto = await crearRespaldo(configuracion, {
      ahora: () => ahora,
      ejecutarDump: async (_databaseUrl: string, rutaArchivo: string) => writeFile(rutaArchivo, "dump-test"),
    });

    expect(manifiesto.modo).toBe("local");
    if (!manifiesto.archivo) throw new Error("El manifiesto local no contiene el archivo de respaldo.");
    const archivo = await stat(join(directorio, manifiesto.archivo));
    expect(archivo.size).toBe(Buffer.byteLength("dump-test"));
    if (process.platform !== "win32") expect(archivo.mode & 0o777).toBe(0o600);
    await expect(verificarRpo(configuracion, { ahora: () => ahora })).resolves.toMatchObject({
      creadoEn: ahora.toISOString(),
      tamanoBytes: archivo.size,
    });
  });

  test("EQ-06: sube primero el dump OCI y publica latest.json después de confirmar el objeto", async () => {
    const directorio = await crearDirectorioTemporal();
    const configuracion = leerConfiguracionRespaldo({
      BACKUP_MODE: "oci",
      BACKUP_DIR: directorio,
      DATABASE_URL: "postgres://rimaypet:secreto@postgres:5432/rimaypet",
      OCI_OBJECT_STORAGE_ENDPOINT: "https://objectstorage.example.test",
      OCI_BUCKET: "rimaypet",
      OCI_REGION: "us-ashburn-1",
      OCI_ACCESS_KEY_ID: "clave-prueba",
      OCI_SECRET_ACCESS_KEY: "secreto-prueba",
    });
    const llaves: string[] = [];
    const clienteS3 = {
      send: async (comando: PutObjectCommand) => {
        const entrada = comando.input;
        llaves.push(entrada.Key!);
        if (entrada.Key?.endsWith("latest.json")) {
          expect(JSON.parse(entrada.Body as string).llave).toBe(llaves[0]);
        } else {
          const partes: Buffer[] = [];
          for await (const parte of entrada.Body as AsyncIterable<Buffer>) partes.push(Buffer.from(parte));
          expect(Buffer.concat(partes).toString()).toBe("dump-test");
        }
        return {};
      },
    };
    const ahora = new Date("2026-12-17T18:00:00.000Z");

    const manifiesto = await crearRespaldo(configuracion, {
      ahora: () => ahora,
      clienteS3,
      logger,
      ejecutarDump: async (_databaseUrl: string, rutaArchivo: string) => writeFile(rutaArchivo, "dump-test"),
    });

    expect(llaves).toHaveLength(2);
    expect(llaves[0]).toMatch(/^rimaypet\/rimaypet-.*\.dump$/);
    expect(llaves[1]).toBe("rimaypet/latest.json");
    expect(manifiesto.llave).toBe(llaves[0]);
    const archivoLocal = join(directorio, llaves[0].split("/").at(-1)!);
    await expect(readFile(archivoLocal)).rejects.toThrow();
  });

  test("EQ-06: usa carga multipart para dumps mayores que una parte", async () => {
    const directorio = await crearDirectorioTemporal();
    const configuracion = leerConfiguracionRespaldo({
      BACKUP_MODE: "oci",
      BACKUP_DIR: directorio,
      DATABASE_URL: "postgres://rimaypet@postgres:5432/rimaypet",
      OCI_OBJECT_STORAGE_ENDPOINT: "https://objectstorage.example.test",
      OCI_BUCKET: "rimaypet",
      OCI_REGION: "us-ashburn-1",
      OCI_ACCESS_KEY_ID: "clave-prueba",
      OCI_SECRET_ACCESS_KEY: "secreto-prueba",
    });
    const comandos: string[] = [];
    const clienteS3 = {
      send: async (comando: PutObjectCommand) => {
        const nombre = comando.constructor.name;
        comandos.push(nombre);
        if (nombre === "CreateMultipartUploadCommand") return { UploadId: "carga-prueba" };
        if (nombre === "UploadPartCommand") return { ETag: `parte-${comandos.length}` };
        return {};
      },
    };

    await crearRespaldo(configuracion, {
      clienteS3,
      logger,
      ejecutarDump: async (_databaseUrl: string, rutaArchivo: string) => {
        await writeFile(rutaArchivo, Buffer.alloc(16 * 1024 * 1024 + 1));
      },
    });

    expect(comandos).toEqual([
      "CreateMultipartUploadCommand",
      "UploadPartCommand",
      "UploadPartCommand",
      "CompleteMultipartUploadCommand",
      "PutObjectCommand",
    ]);
  });

  test("EQ-06: rechaza el estado local cuando el respaldo supera el RPO", async () => {
    const directorio = await crearDirectorioTemporal();
    const configuracion = leerConfiguracionRespaldo({
      BACKUP_MODE: "local",
      BACKUP_DIR: directorio,
      DATABASE_URL: "postgres://rimaypet@postgres:5432/rimaypet",
    });
    const creadoEn = new Date("2026-12-15T00:00:00.000Z");
    await crearRespaldo(configuracion, {
      ahora: () => creadoEn,
      ejecutarDump: async (_databaseUrl: string, rutaArchivo: string) => writeFile(rutaArchivo, "dump-test"),
    });

    await expect(verificarRpo(configuracion, {
      ahora: () => new Date("2026-12-17T00:00:00.000Z"),
    })).rejects.toThrow("supera el RPO");
  });
});
