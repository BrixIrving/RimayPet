import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { Pool } from "pg";
import { CacheFeedMemoria } from "../src/modulos/publicaciones/infraestructura/cache-feed-memoria.ts";
import { sembrarP7 } from "./seed-p7.ts";

interface Medicion { nombre: string; sinIndice: string; conIndice: string; }
const feedBase = `
  SELECT p.id, p.id_mascota, p.id_autor, p.texto, p.medios, p.creado_en
  FROM benchmark_p7.publicaciones p
  INNER JOIN benchmark_p7.seguimientos s ON s.id_mascota = p.id_mascota
  WHERE s.id_seguidor = $1
`;

function textoPlan(rows: Array<{ "QUERY PLAN": string }>): string { return rows.map((r) => r["QUERY PLAN"]).join("\n"); }
function tiempoPlan(plan: string): string { return plan.match(/Execution Time: ([\d.]+) ms/)?.[1] ?? "sin dato"; }
function nodoPlan(plan: string): string {
  return plan.split("\n").find((l) => /Seq Scan|Index Scan|Bitmap Heap Scan|Bitmap Index Scan|Nested Loop|Hash Join/.test(l))?.trim() ?? "sin nodo reconocido";
}
function buffersPlan(plan: string): string {
  const line = plan.split("\n").find((l) => l.includes("Buffers:"));
  return line?.match(/Buffers: (.*)$/)?.[1] ?? "sin dato";
}
function filaComparacion(m: Medicion): string {
  return `| ${m.nombre} | ${tiempoPlan(m.sinIndice)} | ${tiempoPlan(m.conIndice)} | ${nodoPlan(m.sinIndice)} | ${nodoPlan(m.conIndice)} | ${buffersPlan(m.sinIndice)} | ${buffersPlan(m.conIndice)} |`;
}

async function explicar(pool: Pool, nombre: string, sql: string, parametros: unknown[], sinIndice: string, prepararIndice: string): Promise<Medicion> {
  await pool.query(sinIndice);
  await pool.query(`ANALYZE benchmark_p7.${nombre === "alerta por radio" ? "propietarios" : nombre.startsWith("feed") ? "publicaciones" : nombre === "lectura de bandeja" ? "bandeja_salida" : "reportes"}`);
  const sin = textoPlan((await pool.query(`EXPLAIN (ANALYZE, BUFFERS) ${sql}`, parametros)).rows);

  await pool.query(prepararIndice);
  const tabla = nombre === "alerta por radio" ? "propietarios" : nombre.startsWith("feed") ? "publicaciones" : nombre === "lectura de bandeja" ? "bandeja_salida" : "reportes";
  await pool.query(`ANALYZE benchmark_p7.${tabla}`);
  const con = textoPlan((await pool.query(`EXPLAIN (ANALYZE, BUFFERS) ${sql}`, parametros)).rows);
  return { nombre, sinIndice: sin, conIndice: con };
}

async function explicarBandejaConBloqueo(pool: Pool): Promise<Medicion> {
  const cliente = await pool.connect();
  const query = `SELECT id, tipo, datos, ocurrio_en, id_correlacion, estado, intentos
    FROM benchmark_p7.bandeja_salida
    WHERE estado = 'pendiente' AND disponible_en <= NOW()
    ORDER BY creado_en ASC LIMIT 100 FOR UPDATE SKIP LOCKED`;
  try {
    await cliente.query("DROP INDEX IF EXISTS benchmark_p7.p7_idx_bandeja_disponibles");
    await cliente.query("ANALYZE benchmark_p7.bandeja_salida");
    await cliente.query("BEGIN");
    const sin = textoPlan((await cliente.query(`EXPLAIN (ANALYZE, BUFFERS) ${query}`)).rows);
    await cliente.query("ROLLBACK");

    await cliente.query("CREATE INDEX p7_idx_bandeja_disponibles ON benchmark_p7.bandeja_salida (disponible_en, creado_en) WHERE estado = 'pendiente'");
    await cliente.query("ANALYZE benchmark_p7.bandeja_salida");
    await cliente.query("BEGIN");
    const con = textoPlan((await cliente.query(`EXPLAIN (ANALYZE, BUFFERS) ${query}`)).rows);
    await cliente.query("ROLLBACK");
    return { nombre: "lectura de bandeja (SKIP LOCKED)", sinIndice: sin, conIndice: con };
  } catch (error) {
    try { await cliente.query("ROLLBACK"); } catch { /* conserva el error original */ }
    throw error;
  } finally { cliente.release(); }
}

async function medirCache(pool: Pool): Promise<string> {
  const cache = new CacheFeedMemoria(30_000);
  const limite = 20;
  const usuarios = Array.from({ length: 20 }, (_, i) => `follower-${String(i + 1).padStart(5, "0")}`);
  const consultaFeed = async (idSeguidor: string) => {
    const clave = `feed:${idSeguidor}:inicio:${limite}`;
    const encontrada = cache.obtener(clave);
    if (encontrada) return encontrada;
    const inicio = performance.now();
    const filas = await pool.query<{ id: string; id_mascota: string; id_autor: string; texto: string; medios: string[]; creado_en: Date }>(
      `${feedBase} ORDER BY p.creado_en DESC, p.id DESC LIMIT $2`, [idSeguidor, limite],
    );
    cache.registrarConsulta(performance.now() - inicio);
    const pagina = {
      publicaciones: filas.rows.map((r) => ({ id: r.id, idMascota: r.id_mascota, idAutor: r.id_autor, texto: r.texto, medios: r.medios, creadoEn: r.creado_en.toISOString() })),
      siguienteCursor: null,
    };
    cache.guardar(clave, pagina);
    return pagina;
  };

  const burst = usuarios.map((u) => consultaFeed(u));
  await Promise.all(burst);
  const alTerminarRafaga = { total: pool.totalCount, inactivas: pool.idleCount, esperando: pool.waitingCount };
  for (let ronda = 0; ronda < 4; ronda++) await Promise.all(usuarios.map((u) => consultaFeed(u)));

  const m = cache.metricas();
  const total = m.aciertos + m.fallos;
  const porcentaje = total === 0 ? 0 : (100 * m.aciertos / total);
  return [
    "| Métrica | Valor medido |",
    "|---|---:|",
    `| Peticiones de feed en la prueba corta | ${total} |`,
    `| Aciertos de caché | ${m.aciertos} |`,
    `| Fallos de caché | ${m.fallos} |`,
    `| Porcentaje de acierto | ${porcentaje.toFixed(2)} % |`,
    `| Consultas SQL del feed por miss | ${m.consultas} |`,
    `| Tiempo acumulado de consultas SQL del feed | ${m.duracionConsultaMs.toFixed(3)} ms |`,
    `| Pool configurado (max) | ${pool.options.max} |`,
    `| Pool tras el burst (total / inactivas / esperando) | ${alTerminarRafaga.total} / ${alTerminarRafaga.inactivas} / ${alTerminarRafaga.esperando} |`,
  ].join("\n");
}

function rutaEvidencia(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), "../../../docs/05-sprint-2/evidencias/bd-y-cache.md");
}

async function ejecutar(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL debe estar configurada.");
  const pool = new Pool({ connectionString: url, max: 20, application_name: "rimaypet-p7-benchmark" });
  const salida = rutaEvidencia();
  const mediciones: Medicion[] = [];
  let conectada = false;
  let seedCompletado = false;
  try {
    const entorno = await pool.query<{ base: string; version: string; postgis: string }>(
      "SELECT current_database() AS base, version() AS version, postgis_full_version() AS postgis",
    );
    conectada = true;
    const filas = await sembrarP7(pool);
    seedCompletado = true;

    mediciones.push(await explicar(pool, "alerta por radio",
      `SELECT id FROM benchmark_p7.propietarios
       WHERE alertas_activas = TRUE AND ubicacion IS NOT NULL
         AND ST_DWithin(ubicacion, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3::double precision * 1000)
         AND ST_DWithin(ubicacion, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, LEAST($3::double precision, radio_km) * 1000)`,
      [-74.223, -13.158, 0.35],
      "DROP INDEX IF EXISTS benchmark_p7.p7_idx_propietarios_ubicacion_gist",
      "CREATE INDEX p7_idx_propietarios_ubicacion_gist ON benchmark_p7.propietarios USING GIST (ubicacion)",
    ));
    mediciones.push(await explicar(pool, "feed por cursor",
      `${feedBase} AND (p.creado_en, p.id) < ($2::timestamptz, $3::text)
       ORDER BY p.creado_en DESC, p.id DESC LIMIT $4`,
      ["follower-00001", "2025-12-30 03:16:40+00", "post-161000", 50],
      "DROP INDEX IF EXISTS benchmark_p7.p7_idx_publicaciones_feed_cursor; DROP INDEX IF EXISTS benchmark_p7.p7_idx_seguimientos_seguidor",
      "CREATE INDEX p7_idx_seguimientos_seguidor ON benchmark_p7.seguimientos (id_seguidor, id_mascota); CREATE INDEX p7_idx_publicaciones_feed_cursor ON benchmark_p7.publicaciones (id_mascota, creado_en DESC, id DESC)",
    ));
    mediciones.push(await explicar(pool, "feed con OFFSET",
      `${feedBase} ORDER BY p.creado_en DESC, p.id DESC LIMIT $2 OFFSET $3`,
      ["follower-00001", 50, 9000],
      "DROP INDEX IF EXISTS benchmark_p7.p7_idx_publicaciones_feed_cursor; DROP INDEX IF EXISTS benchmark_p7.p7_idx_seguimientos_seguidor",
      "CREATE INDEX p7_idx_seguimientos_seguidor ON benchmark_p7.seguimientos (id_seguidor, id_mascota); CREATE INDEX p7_idx_publicaciones_feed_cursor ON benchmark_p7.publicaciones (id_mascota, creado_en DESC, id DESC)",
    ));
    mediciones.push(await explicarBandejaConBloqueo(pool));
    mediciones.push(await explicar(pool, "estado público",
      "SELECT id, nombre_mascota, estado FROM benchmark_p7.reportes WHERE id = $1",
      ["alert-100000"],
      "DROP INDEX IF EXISTS benchmark_p7.p7_idx_reportes_estado_id",
      "CREATE INDEX p7_idx_reportes_estado_id ON benchmark_p7.reportes (id)",
    ));
    const tabla = [
      "| Consulta | Sin índice (ms) | Con índice (ms) | Nodo sin índice | Nodo con índice | Buffers sin índice | Buffers con índice |",
      "|---|---:|---:|---|---|---|---|",
      ...mediciones.map(filaComparacion),
    ].join("\n");
    const cache = await medirCache(pool);
    const bloques = mediciones.map((m) => `### ${m.nombre}\n\n#### Sin índice\n\n\`\`\`text\n${m.sinIndice}\n\`\`\`\n\n#### Con índice\n\n\`\`\`text\n${m.conIndice}\n\`\`\``).join("\n\n");
    const contenido = [
      "# Evidencia P7: análisis de base de datos y caché",
      "",
      `- Ejecutado: ${new Date().toISOString()}`,
      `- Base: ${entorno.rows[0]!.base}`,
      `- Servidor: ${entorno.rows[0]!.version}`,
      `- PostGIS: ${entorno.rows[0]!.postgis}`,
      "- Dataset creado por `scripts/seed-p7.ts` dentro de `benchmark_p7`; las tablas operativas no se modifican.",
      "",
      "## Conteos sembrados",
      "",
      "| Tabla | Filas reales |",
      "|---|---:|",
      ...Object.entries(filas).map(([k, v]) => `| ${k} | ${v} |`),
      "",
      "## Comparación EXPLAIN (ANALYZE, BUFFERS)",
      "",
      tabla,
      "",
      "Los tiempos, nodos y buffers de la tabla se derivan de las salidas PostgreSQL completas pegadas debajo. El `OFFSET` mide una página profunda con 9 000 filas descartadas; la consulta por cursor usa la clave correspondiente a ese punto.",
      "",
      "## Prueba corta de caché y pool",
      "",
      "Se hicieron 20 lecturas frías concurrentes de distintos seguidores y 4 rondas calientes sobre las mismas claves. Se usó `CacheFeedMemoria` y un `pg.Pool` con máximo 20 conexiones.",
      "",
      cache,
      "",
      "## Salida completa de PostgreSQL",
      "",
      bloques,
      "",
      "## Lectura de los resultados",
      "",
      "Los planes, tiempos y buffers anteriores son la salida real de esta ejecución. La comparación es de una prueba local y de un dataset sintético; no se extrapola como garantía de producción. Para cambiar conclusiones, repite con el mismo script, servidor y perfil de carga.",
      "",
    ].join("\n");
    mkdirSync(dirname(salida), { recursive: true });
    writeFileSync(salida, contenido, "utf8");
    console.log(`Evidencia escrita en ${salida}`);
    console.log(tabla);
    console.log(cache);
  } catch (error) {
    const cause = error as { code?: string; errors?: Array<{ code?: string; address?: string; port?: number }> };
    const detalle = cause.errors?.map((e) => `${e.code ?? "error"} ${e.address ?? ""}:${e.port ?? ""}`).join(", ") ?? `${cause.code ?? "error"}: ${(error as Error).message}`;
    const planesParciales = mediciones.map((m) => `## ${m.nombre}\n\n### Sin índice\n\n\`\`\`text\n${m.sinIndice}\n\`\`\`\n\n### Con índice\n\n\`\`\`text\n${m.conIndice}\n\`\`\``);
    const estado = !conectada
      ? "no se pudo conectar; no se ejecutaron seed ni planes EXPLAIN"
      : seedCompletado
        ? "ejecución parcial; el esquema aislado quedó sembrado y se incluyen las consultas ya medidas"
        : "ejecución incompleta durante la siembra; no hay planes EXPLAIN";
    mkdirSync(dirname(salida), { recursive: true });
    writeFileSync(salida, [
      "# Evidencia P7: análisis de base de datos y caché",
      "",
      `- Intento ejecutado: ${new Date().toISOString()}`,
      `- Estado: **${estado}**.`,
      `- Salida real: \`${detalle}\`.`,
      ...planesParciales,
      "- Cuando PostgreSQL 19 con PostGIS esté disponible en `DATABASE_URL`, ejecuta `npm run analizar:p7`; el script volverá a sembrar el esquema aislado `benchmark_p7` y reemplazará este informe con las salidas reales.",
      "",
    ].join("\n"), "utf8");
    throw error;
  } finally {
    if (seedCompletado) {
      try {
        await pool.query(`
          CREATE INDEX IF NOT EXISTS p7_idx_propietarios_ubicacion_gist ON benchmark_p7.propietarios USING GIST (ubicacion);
          CREATE INDEX IF NOT EXISTS p7_idx_seguimientos_seguidor ON benchmark_p7.seguimientos (id_seguidor, id_mascota);
          CREATE INDEX IF NOT EXISTS p7_idx_publicaciones_feed_cursor ON benchmark_p7.publicaciones (id_mascota, creado_en DESC, id DESC);
          CREATE INDEX IF NOT EXISTS p7_idx_bandeja_disponibles ON benchmark_p7.bandeja_salida (disponible_en, creado_en) WHERE estado = 'pendiente';
          CREATE INDEX IF NOT EXISTS p7_idx_reportes_estado_id ON benchmark_p7.reportes (id);
        `);
      } catch { /* si el servidor se perdió, la próxima siembra recreará el esquema */ }
    }
    await pool.end();
  }
}

await ejecutar();
