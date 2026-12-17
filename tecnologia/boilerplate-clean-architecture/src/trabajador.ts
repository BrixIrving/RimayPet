import { pathToFileURL } from "node:url";
import { crearAplicacionPg } from "./composicion.ts";

// Cada iteración reclama filas con FOR UPDATE SKIP LOCKED; la transacción las conserva hasta completar la entrega.
export async function ejecutarUnaVez(databaseUrl: string): Promise<number> {
  const instancia = await crearAplicacionPg(databaseUrl);
  try {
    return await instancia.despachador.despacharPendientes();
  } finally {
    await instancia.pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL es obligatorio para iniciar el worker PostgreSQL.");
  if (process.argv.includes("--once")) {
    void ejecutarUnaVez(databaseUrl).then((procesados) => {
      console.log(`Ejecución única del worker completada; eventos procesados: ${procesados}`);
    }).catch((error: unknown) => {
      console.error("No se pudieron despachar los eventos de la bandeja.", error instanceof Error ? error.message : "error desconocido");
      process.exitCode = 1;
    });
  } else void crearAplicacionPg(databaseUrl).then((instancia) => {
    const intervalo = Math.max(100, Number(process.env.WORKER_INTERVAL_MS ?? 1000));
    let ejecutando = false;
    const ciclo = setInterval(() => {
      if (ejecutando) return;
      ejecutando = true;
      void instancia.despachador.despacharPendientes().catch((error: unknown) => {
        console.error("No se pudieron despachar los eventos de la bandeja.", error instanceof Error ? error.message : "error desconocido");
      }).finally(() => { ejecutando = false; });
    }, intervalo);
    const detener = () => {
      clearInterval(ciclo);
      void instancia.pool.end().finally(() => process.exit(0));
    };
    process.once("SIGINT", detener);
    process.once("SIGTERM", detener);
    console.log("Worker PostgreSQL iniciado");
  }).catch(() => { console.error("No se pudo iniciar el worker PostgreSQL."); process.exitCode = 1; });
}
