import { Pool } from "pg";

/** Crea un conjunto determinista en un esquema aislado; no modifica los esquemas operativos. */
export async function sembrarP7(pool: Pool): Promise<Record<string, number>> {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query("CREATE EXTENSION IF NOT EXISTS postgis");
    await cliente.query("CREATE SCHEMA IF NOT EXISTS benchmark_p7");
    await cliente.query(`
      DROP TABLE IF EXISTS benchmark_p7.reportes, benchmark_p7.bandeja_salida,
        benchmark_p7.publicaciones, benchmark_p7.seguimientos,
        benchmark_p7.mascotas, benchmark_p7.propietarios CASCADE;
      CREATE TABLE benchmark_p7.propietarios (
        id TEXT NOT NULL, nombre TEXT NOT NULL, ubicacion geography(Point, 4326) NOT NULL,
        radio_km DOUBLE PRECISION NOT NULL, alertas_activas BOOLEAN NOT NULL
      );
      CREATE TABLE benchmark_p7.mascotas (
        id TEXT NOT NULL, id_propietario TEXT NOT NULL, nombre TEXT NOT NULL, especie TEXT NOT NULL
      );
      CREATE TABLE benchmark_p7.publicaciones (
        id TEXT NOT NULL, id_mascota TEXT NOT NULL, id_autor TEXT NOT NULL, texto TEXT NOT NULL,
        medios JSONB NOT NULL, creado_en TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE benchmark_p7.seguimientos (
        id_seguidor TEXT NOT NULL, id_mascota TEXT NOT NULL, creado_en TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE benchmark_p7.bandeja_salida (
        id TEXT NOT NULL, tipo TEXT NOT NULL, datos JSONB NOT NULL, ocurrio_en TIMESTAMPTZ NOT NULL,
        id_correlacion TEXT NOT NULL, estado TEXT NOT NULL, intentos INTEGER NOT NULL,
        disponible_en TIMESTAMPTZ NOT NULL, creado_en TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE benchmark_p7.reportes (
        id TEXT NOT NULL, nombre_mascota TEXT NOT NULL, estado TEXT NOT NULL,
        descripcion TEXT NOT NULL, ubicacion geography(Point, 4326) NOT NULL, creado_en TIMESTAMPTZ NOT NULL
      );
    `);

    await cliente.query(`
      INSERT INTO benchmark_p7.propietarios (id, nombre, ubicacion, radio_km, alertas_activas)
      SELECT 'owner-' || lpad(n::text, 5, '0'), 'Propietario ' || n,
        ST_SetSRID(ST_MakePoint(-74.223 + (((n - 1) % 100) - 50) * 0.001,
          -13.158 + ((floor((n - 1) / 100)::int - 50) * 0.001)), 4326)::geography,
        1.5 + (n % 7) * 0.25, n % 10 <> 0
      FROM generate_series(1, 10000) AS g(n);

      INSERT INTO benchmark_p7.mascotas (id, id_propietario, nombre, especie)
      SELECT 'pet-' || lpad(n::text, 5, '0'), 'owner-' || lpad((floor((n - 1) / 2)::int + 1)::text, 5, '0'),
        'Mascota ' || n, CASE WHEN n % 2 = 0 THEN 'perro' ELSE 'gato' END
      FROM generate_series(1, 20000) AS g(n);

      INSERT INTO benchmark_p7.publicaciones (id, id_mascota, id_autor, texto, medios, creado_en)
      SELECT 'post-' || lpad(n::text, 6, '0'),
        'pet-' || lpad((((n - 1) % 20000) + 1)::text, 5, '0'),
        'owner-' || lpad((floor((n - 1) / 2)::int + 1)::text, 5, '0'),
        'Publicación reproducible ' || n, '[]'::jsonb,
        TIMESTAMPTZ '2026-01-01 00:00:00+00' - n * INTERVAL '1 second'
      FROM generate_series(1, 200000) AS g(n);

      INSERT INTO benchmark_p7.seguimientos (id_seguidor, id_mascota, creado_en)
      SELECT 'follower-' || lpad((floor((n - 1) / 1000)::int + 1)::text, 5, '0'),
        'pet-' || lpad((((n - 1) % 1000) + 1)::text, 5, '0'), NOW()
      FROM generate_series(1, 100000) AS g(n);

      INSERT INTO benchmark_p7.bandeja_salida
        (id, tipo, datos, ocurrio_en, id_correlacion, estado, intentos, disponible_en, creado_en)
      SELECT 'event-' || lpad(n::text, 6, '0'), 'MascotaPerdidaReportada',
        jsonb_build_object('idReporte', 'alert-' || lpad(n::text, 6, '0')),
        NOW() - n * INTERVAL '1 second', 'corr-' || n,
        CASE WHEN n % 1000 = 0 THEN 'pendiente' WHEN n % 2 = 0 THEN 'procesado' ELSE 'fallido' END,
        0, NOW() - INTERVAL '5 minutes', NOW() - n * INTERVAL '1 second'
      FROM generate_series(1, 100000) AS g(n);

      INSERT INTO benchmark_p7.reportes (id, nombre_mascota, estado, descripcion, ubicacion, creado_en)
      SELECT 'alert-' || lpad(n::text, 6, '0'), 'Mascota ' || n,
        CASE WHEN n % 3 = 0 THEN 'encontrada' ELSE 'perdida' END,
        'Reporte de prueba ' || n,
        ST_SetSRID(ST_MakePoint(-74.223 + ((n % 100) - 50) * 0.001,
          -13.158 + ((floor((n - 1) / 100)::int % 100) - 50) * 0.001), 4326)::geography,
        TIMESTAMPTZ '2026-01-01 00:00:00+00' - n * INTERVAL '1 second'
      FROM generate_series(1, 200000) AS g(n);
    `);

    await cliente.query(`
      CREATE INDEX p7_idx_seguimientos_seguidor ON benchmark_p7.seguimientos (id_seguidor, id_mascota);
      CREATE INDEX p7_idx_publicaciones_feed_cursor ON benchmark_p7.publicaciones (id_mascota, creado_en DESC, id DESC);
      CREATE INDEX p7_idx_bandeja_disponibles ON benchmark_p7.bandeja_salida (disponible_en, creado_en) WHERE estado = 'pendiente';
      CREATE INDEX p7_idx_reportes_estado_id ON benchmark_p7.reportes (id);
      CREATE INDEX p7_idx_propietarios_ubicacion_gist ON benchmark_p7.propietarios USING GIST (ubicacion);
      ANALYZE benchmark_p7.propietarios;
      ANALYZE benchmark_p7.mascotas;
      ANALYZE benchmark_p7.publicaciones;
      ANALYZE benchmark_p7.seguimientos;
      ANALYZE benchmark_p7.bandeja_salida;
      ANALYZE benchmark_p7.reportes;
    `);
    await cliente.query("COMMIT");

    const counts = await cliente.query<{ tabla: string; filas: string }>(`
      SELECT 'propietarios' AS tabla, count(*)::text AS filas FROM benchmark_p7.propietarios
      UNION ALL SELECT 'mascotas', count(*)::text FROM benchmark_p7.mascotas
      UNION ALL SELECT 'publicaciones', count(*)::text FROM benchmark_p7.publicaciones
      UNION ALL SELECT 'seguimientos', count(*)::text FROM benchmark_p7.seguimientos
      UNION ALL SELECT 'bandeja_salida', count(*)::text FROM benchmark_p7.bandeja_salida
      UNION ALL SELECT 'reportes_estado_publico', count(*)::text FROM benchmark_p7.reportes
    `);
    return Object.fromEntries(counts.rows.map((r) => [r.tabla, Number(r.filas)]));
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}

if (process.argv[1]?.toLowerCase().endsWith("seed-p7.ts")) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL debe estar configurada.");
  const pool = new Pool({ connectionString: url, max: 20, application_name: "rimaypet-p7-seed" });
  try {
    console.log(JSON.stringify({ esquema: "benchmark_p7", filas: await sembrarP7(pool) }, null, 2));
  } finally { await pool.end(); }
}
