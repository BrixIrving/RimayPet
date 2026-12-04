import { describe, test, expect } from "@jest/globals";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { ejecutarMigraciones } from "../compartido/bd/migraciones.ts";
import { UnidadDeTrabajoPg } from "../compartido/eventos/unidad-de-trabajo-pg.ts";
import { RepositorioPerfilesPg } from "../modulos/perfiles/infraestructura/repositorio-perfiles-pg.ts";
import { RepositorioReportesPg } from "../modulos/alertas/infraestructura/repositorio-reportes-pg.ts";
import { ReporteMascotaPerdida } from "../modulos/alertas/dominio/reporte.ts";
import { crearEvento } from "../compartido/eventos/evento.ts";
import { generateKeyPairSync } from "node:crypto";
import { crearAplicacionPg } from "../composicion.ts";

const habilitada = Boolean(process.env.DATABASE_URL);
const suite = habilitada ? describe : describe.skip;

suite("Integración PostgreSQL y PostGIS", () => {
  let pool: Pool;
  beforeAll(async () => {
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
    await ejecutarMigraciones(pool);
  });
  afterAll(async () => { await pool.end(); });

  test("CA-ALE-04: revierte el reporte y el evento si falla una operación de la transacción", async () => {
    const id = randomUUID();
    const repo = new RepositorioReportesPg(pool);
    const uow = new UnidadDeTrabajoPg(pool);
    const reporte = ReporteMascotaPerdida.crear({ id, idMascota: randomUUID(), idPropietario: randomUUID(), nombreMascota: "Luna", latitud: -13.16, longitud: -74.22, radioKm: 3 });
    await expect(uow.ejecutar(async (tx) => {
      await repo.guardar(reporte, tx);
      tx.publicar(crearEvento("MascotaPerdidaReportada", { idReporte: id }, randomUUID(), new Date().toISOString()));
      throw new Error("fallo intencional de integración");
    })).rejects.toThrow("fallo intencional de integración");
    const resultado = await pool.query(`SELECT (SELECT count(*) FROM alertas.reportes WHERE id = $1) AS reportes, (SELECT count(*) FROM compartido.bandeja_salida WHERE tipo = $2 AND datos->>'idReporte' = $1) AS eventos`, [id, "MascotaPerdidaReportada"]);
    expect(Number(resultado.rows[0].reportes)).toBe(0);
    expect(Number(resultado.rows[0].eventos)).toBe(0);
  });

  test("CA-PER-05: ST_DWithin aplica el menor radio del reporte y del usuario", async () => {
    const id = `prueba-${randomUUID()}`;
    const repo = new RepositorioPerfilesPg(pool);
    const cliente = await pool.connect();
    try {
      await cliente.query(`INSERT INTO perfiles.propietarios (id, nombre, ubicacion, radio_km, alertas_activas) VALUES ($1, 'Prueba', ST_SetSRID(ST_MakePoint(-74.22, -13.16),4326)::geography, 0.5, TRUE)`, [id]);
      const filas = await repo.propietariosCercanos(-13.16, -74.22, 5);
      expect(filas.some((p) => p.id === id)).toBe(true);
    } finally {
      await cliente.query(`DELETE FROM perfiles.propietarios WHERE id = $1`, [id]);
      cliente.release();
    }
  });

  test("CA-PER-06: EXPLAIN de ST_DWithin puede usar el índice GiST de ubicaciones", async () => {
    const cliente = await pool.connect();
    try {
      await cliente.query("BEGIN");
      await cliente.query("SET LOCAL enable_seqscan = off");
      const plan = await cliente.query(
        `EXPLAIN SELECT id FROM perfiles.propietarios WHERE ST_DWithin(ubicacion, ST_SetSRID(ST_MakePoint($1, $2),4326)::geography, $3)`,
        [-74.22, -13.16, 5000],
      );
      expect(plan.rows.map((r) => Object.values(r).join(" ")).join(" ")).toMatch(/idx_propietarios_ubicacion_gist/i);
      await cliente.query("ROLLBACK");
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    } finally { cliente.release(); }
  });

  test("CA-ALE-08: el avistamiento y su evento se guardan juntos", async () => {
    const idReporte = randomUUID();
    const idAvistamiento = randomUUID();
    const idEvento = randomUUID();
    const uow = new UnidadDeTrabajoPg(pool);
    const repo = new RepositorioReportesPg(pool);
    await pool.query(
      `INSERT INTO alertas.reportes (id, id_mascota, id_propietario, nombre_mascota, ubicacion, radio_km, estado)
       VALUES ($1, $2, $3, 'Luna', ST_SetSRID(ST_MakePoint(-74.22, -13.16),4326)::geography, 3, 'perdida')`,
      [idReporte, randomUUID(), randomUUID()],
    );
    try {
      await uow.ejecutar(async (tx) => {
        await repo.registrarAvistamiento!({ id: idAvistamiento, idReporte, idUsuario: randomUUID(), latitud: -13.15, longitud: -74.21 }, tx);
        tx.publicar(crearEvento("AvistamientoRegistrado", { idAvistamiento, idReporte }, idEvento, new Date().toISOString()));
      });
      const datos = await pool.query(
        `SELECT (SELECT count(*) FROM alertas.avistamientos WHERE id = $1) AS avistamientos,
                (SELECT count(*) FROM compartido.bandeja_salida WHERE id = $2) AS eventos`,
        [idAvistamiento, idEvento],
      );
      expect(Number(datos.rows[0].avistamientos)).toBe(1);
      expect(Number(datos.rows[0].eventos)).toBe(1);
    } finally {
      await pool.query(`DELETE FROM alertas.reportes WHERE id = $1`, [idReporte]);
      await pool.query(`DELETE FROM compartido.bandeja_salida WHERE id = $1`, [idEvento]);
    }
  });

  test("CA-IDE-01, CA-IDE-02 y CA-IDE-09: PostgreSQL persiste el usuario único y el evento en una transacción", async () => {
    const claves = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, { privada: claves.privateKey, publica: claves.publicKey });
    const correo = `ide-${randomUUID()}@example.com`;
    let idUsuario = "";
    try {
      const registro = await app.identidad!.controlador.postRegistro({ correo, contrasena: "contraseña-segura-123" });
      expect(registro.estado).toBe(201);
      idUsuario = (registro.cuerpo as { id: string }).id;
      expect(JSON.stringify(registro.cuerpo)).not.toMatch(/hash|contrasena/i);
      expect((await app.identidad!.controlador.postRegistro({ correo, contrasena: "contraseña-segura-123" })).estado).toBe(409);
      const evento = await app.pool.query(`SELECT count(*) FROM compartido.bandeja_salida WHERE tipo = 'UsuarioRegistrado' AND datos->>'idUsuario' = $1`, [idUsuario]);
      expect(Number(evento.rows[0].count)).toBe(1);
    } finally {
      if (idUsuario) {
        await app.pool.query(`DELETE FROM compartido.bandeja_salida WHERE datos->>'idUsuario' = $1`, [idUsuario]);
        await app.pool.query(`DELETE FROM identidad.usuarios WHERE id = $1`, [idUsuario]);
      }
      await app.pool.end();
    }
  });

  test("CA-IDE-05 y CA-IDE-06: PostgreSQL rota refresh y revoca la familia ante su reutilización", async () => {
    const claves = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, { privada: claves.privateKey, publica: claves.publicKey });
    const correo = `ide-${randomUUID()}@example.com`;
    let idUsuario = "";
    try {
      const registro = await app.identidad!.controlador.postRegistro({ correo, contrasena: "contraseña-segura-123" });
      idUsuario = (registro.cuerpo as { id: string }).id;
      const login = await app.identidad!.controlador.postLogin({ correo, contrasena: "contraseña-segura-123" }, "192.0.2.11");
      const refresh0 = (login.cuerpo as { refreshToken: string }).refreshToken;
      const rotacion = await app.identidad!.controlador.postRefresh({ refreshToken: refresh0 });
      expect(rotacion.estado).toBe(200);
      const refresh1 = (rotacion.cuerpo as { refreshToken: string }).refreshToken;
      expect((await app.identidad!.controlador.postRefresh({ refreshToken: refresh0 })).estado).toBe(401);
      expect((await app.identidad!.controlador.postRefresh({ refreshToken: refresh1 })).estado).toBe(401);
      const otroLogin = await app.identidad!.controlador.postLogin({ correo, contrasena: "contraseña-segura-123" }, "192.0.2.11");
      const refreshLogout = (otroLogin.cuerpo as { refreshToken: string }).refreshToken;
      expect((await app.identidad!.controlador.postLogout({ refreshToken: refreshLogout })).estado).toBe(204);
      expect((await app.identidad!.controlador.postRefresh({ refreshToken: refreshLogout })).estado).toBe(401);
    } finally {
      if (idUsuario) {
        await app.pool.query(`DELETE FROM compartido.bandeja_salida WHERE datos->>'idUsuario' = $1`, [idUsuario]);
        await app.pool.query(`DELETE FROM identidad.usuarios WHERE id = $1`, [idUsuario]);
      }
      await app.pool.end();
    }
  });
});
