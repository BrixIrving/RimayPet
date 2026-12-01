import { pathToFileURL } from "node:url";
import { crearAplicacion, crearAplicacionPg } from "./composicion.ts";

// El worker comparte el código con la API y se comunica con ella solo mediante la bandeja de salida.
// Con los adaptadores en memoria de este ejemplo no comparte estado; en producción lee la tabla de PostgreSQL.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = process.env.DATABASE_URL ? crearAplicacionPg(process.env.DATABASE_URL) : Promise.resolve(crearAplicacion());
  void app.then((instancia) => {
    setInterval(() => { instancia.despachador.despacharPendientes().catch((e) => console.error(e)); }, 2000);
    console.log("Worker de eventos iniciado");
  });
}
