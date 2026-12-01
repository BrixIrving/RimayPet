import { Pool } from "pg";

/** Crea un pool de PostgreSQL respetando el límite de 20 conexiones por réplica. */
export function crearPool(databaseUrl: string): Pool {
  return new Pool({
    connectionString: databaseUrl,
    max: 20,
  });
}
