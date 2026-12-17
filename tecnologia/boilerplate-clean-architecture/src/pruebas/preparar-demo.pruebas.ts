import { describe, expect, test } from "@jest/globals";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

describe("Preparación de datos de presentación", () => {
  test("F5: espera a que el worker cree el perfil y muestra las nuevas cuentas", async () => {
    let intentosUbicacionDuenio = 0;
    const servidor = createServer((req, res) => {
      const responder = (status: number, body: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      };

      if (req.url === "/api/v1/auth/register" && req.method === "POST") {
        responder(201, {});
        return;
      }
      if (req.url === "/api/v1/auth/login" && req.method === "POST") {
        let cuerpo = "";
        req.setEncoding("utf8");
        req.on("data", (parte: string) => { cuerpo += parte; });
        req.on("end", () => {
          const correo = (JSON.parse(cuerpo) as { correo: string }).correo;
          responder(200, { accessToken: correo.includes("duenio") ? "token-duenio" : "token-vecino" });
        });
        return;
      }
      if (req.url === "/api/v1/owners/me/location" && req.method === "PUT") {
        if (req.headers.authorization === "Bearer token-duenio" && intentosUbicacionDuenio++ === 0) {
          responder(422, { type: "about:blank", title: "Datos no válidos", status: 422, detail: "El propietario no existe." });
          return;
        }
        responder(200, { estado: "actualizado" });
        return;
      }
      if (req.url === "/api/v1/pets" && req.method === "GET") {
        responder(200, { mascotas: [] });
        return;
      }
      if (req.url === "/api/v1/pets" && req.method === "POST") {
        responder(201, { id: "canela-demo" });
        return;
      }
      responder(404, { detail: "Ruta no encontrada." });
    });

    await new Promise<void>((resolveEscuchar) => servidor.listen(0, "127.0.0.1", resolveEscuchar));
    const direccion = servidor.address() as AddressInfo;
    const proceso = spawn(process.execPath, [
      resolve(raiz, "scripts/preparar-demo.mjs"),
      `http://127.0.0.1:${direccion.port}`,
    ], { env: { ...process.env, DEMO_CLAVE: "ClaveDemoSegura-2026" } });
    let salida = "";
    let error = "";
    proceso.stdout.setEncoding("utf8").on("data", (parte: string) => { salida += parte; });
    proceso.stderr.setEncoding("utf8").on("data", (parte: string) => { error += parte; });

    try {
      const codigo = await new Promise<number | null>((resolveCodigo, reject) => {
        proceso.once("error", reject);
        proceso.once("close", resolveCodigo);
      });
      expect(codigo).toBe(0);
      expect(intentosUbicacionDuenio).toBe(2);
      expect(salida).toContain("Esperando a que el worker cree el perfil de dueño");
      expect(salida).toContain("demo.duenio.presentacion@rimaypet.test");
      expect(salida).toContain("demo.vecino.presentacion@rimaypet.test");
      expect(salida).toContain("Canela: creada");
      expect(error).toBe("");
    } finally {
      if (proceso.exitCode === null) proceso.kill();
      await new Promise<void>((resolveCerrar, reject) => {
        servidor.close((err) => err ? reject(err) : resolveCerrar());
      });
    }
  }, 15_000);
});
