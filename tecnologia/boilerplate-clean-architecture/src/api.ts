import { createServer } from "node:http";
import type { Server } from "node:http";
import { pathToFileURL } from "node:url";
import { crearAplicacion } from "./composicion.ts";
import type { Aplicacion } from "./composicion.ts";

async function leerJson(req: import("node:http").IncomingMessage): Promise<any> {
  const partes: Buffer[] = [];
  for await (const p of req) partes.push(p as Buffer);
  const texto = Buffer.concat(partes).toString("utf8");
  return texto ? JSON.parse(texto) : {};
}
/** Servidor HTTP mínimo. En producción el filtro JWT reemplaza la cabecera x-user-id de este ejemplo. */
export function crearServidor(app: Aplicacion): Server {
  const c = app.alertas.controlador;
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const enviar = (estado: number, cuerpo: unknown) => { res.writeHead(estado, { "content-type": "aplicacion/json" }); res.end(JSON.stringify(cuerpo)); };
    try {
      if (req.method === "GET" && (url.pathname === "/health/live" || url.pathname === "/health/ready")) return enviar(200, { estado: "ok" });
      const usuario = String(req.headers["x-user-id"] ?? "");
      if (req.method === "POST" && url.pathname === "/api/v1/alerts") {
        if (!usuario) return enviar(401, { title: "No autenticado", status: 401 });
        const r = await c.postAlerta(usuario, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      const m = url.pathname.match(/^\/api\/v1\/alerts\/([^/]+)\/status$/);
      if (m && req.method === "GET") { const r = c.getEstado(m[1]!); return enviar(r.estado, r.cuerpo); }
      if (m && req.method === "PATCH") {
        if (!usuario) return enviar(401, { title: "No autenticado", status: 401 });
        const r = await c.patchEstado(usuario, m[1]!, await leerJson(req)); return enviar(r.estado, r.cuerpo);
      }
      enviar(404, { title: "No encontrado", status: 404 });
    } catch { enviar(400, { title: "Solicitud no válida", status: 400 }); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const puerto = Number(process.env.PORT ?? 3000);
  crearServidor(crearAplicacion()).listen(puerto, () => console.log(`API escuchando en el puerto ${puerto}`));
}
