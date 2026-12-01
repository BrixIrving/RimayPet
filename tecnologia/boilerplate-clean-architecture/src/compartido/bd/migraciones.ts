import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Pool } from "pg";

const carpetaPorDefecto = resolve(dirname(fileURLToPath(import.meta.url)), "../../../migrations");

/** Ejecuta en orden las migraciones SQL pendientes y registra cada una en compartido.migraciones. */
export async function ejecutarMigraciones(pool: Pool, directorio = carpetaPorDefecto): Promise<string[]> {
  const archivos = readdirSync(directorio)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const aplicadas: string[] = [];
  const cliente = await pool.connect();
  let bloqueoAdquirido = false;
  try {
    // Evita que las dos réplicas de la API apliquen a la vez una migración pendiente.
    await cliente.query("SELECT pg_advisory_lock(hashtext($1))", ["rimaypet:migraciones"]);
    bloqueoAdquirido = true;
    await cliente.query("CREATE SCHEMA IF NOT EXISTS compartido");
    await cliente.query(`
      CREATE TABLE IF NOT EXISTS compartido.migraciones (
        nombre TEXT PRIMARY KEY,
        aplicado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const res = await cliente.query<{ nombre: string }>("SELECT nombre FROM compartido.migraciones");
    const yaAplicadas = new Set(res.rows.map((r) => r.nombre));

    for (const archivo of archivos) {
      if (yaAplicadas.has(archivo)) continue;
      const sql = readFileSync(join(directorio, archivo), "utf8");
      await cliente.query("BEGIN");
      try {
        await cliente.query(sql);
        await cliente.query("INSERT INTO compartido.migraciones (nombre) VALUES ($1)", [archivo]);
        await cliente.query("COMMIT");
        aplicadas.push(archivo);
      } catch (err) {
        await cliente.query("ROLLBACK");
        throw err;
      }
    }
  } finally {
    try {
      if (bloqueoAdquirido) await cliente.query("SELECT pg_advisory_unlock(hashtext($1))", ["rimaypet:migraciones"]);
    } finally { cliente.release(); }
  }
  return aplicadas;
}
