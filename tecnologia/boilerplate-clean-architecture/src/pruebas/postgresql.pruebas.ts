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
import { ServicioPushSimulado } from "../modulos/notificaciones/infraestructura/servicio-push-simulado.ts";
import { RepositorioSuscripcionesPushPg } from "../modulos/notificaciones/infraestructura/repositorio-suscripciones-pg.ts";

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

  test("CA-ALE-06: Idempotency-Key concurrente crea un solo reporte y un solo evento", async () => {
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, new ServicioPushSimulado());
    const idPropietario = `ale-${randomUUID()}`;
    const clave = `idempotencia-${randomUUID()}`;
    let idMascota: string | undefined;
    let idReporte: string | undefined;
    try {
      await app.perfiles.crearPropietario(idPropietario, "Prueba");
      idMascota = (await app.perfiles.registrarMascota(idPropietario, "Luna", "perro")).id;
      const cuerpo = { idMascota, latitud: -13.16, longitud: -74.22, radioKm: 3 };
      const [a, b] = await Promise.all([
        app.alertas.controlador.postAlerta(idPropietario, cuerpo, clave),
        app.alertas.controlador.postAlerta(idPropietario, cuerpo, clave),
      ]);
      expect(a.estado).toBe(201);
      expect(b.estado).toBe(201);
      idReporte = (a.cuerpo as { id: string }).id;
      expect((b.cuerpo as { id: string }).id).toBe(idReporte);
      const cantidades = await pool.query(
        `SELECT (SELECT count(*) FROM alertas.reportes WHERE clave_idempotencia = $1) AS reportes,
                (SELECT count(*) FROM compartido.bandeja_salida WHERE tipo = 'MascotaPerdidaReportada' AND datos->>'idReporte' = $2) AS eventos`,
        [clave, idReporte],
      );
      expect(cantidades.rows[0]).toEqual({ reportes: "1", eventos: "1" });
    } finally {
      if (idReporte) {
        await pool.query("DELETE FROM compartido.bandeja_salida WHERE datos->>'idReporte' = $1", [idReporte]);
        await pool.query("DELETE FROM alertas.reportes WHERE id = $1", [idReporte]);
      }
      if (idMascota) await pool.query("DELETE FROM perfiles.mascotas WHERE id = $1", [idMascota]);
      await pool.query("DELETE FROM perfiles.propietarios WHERE id = $1", [idPropietario]);
      await app.pool.end();
    }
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

  test("CA-PER-07: recibir UsuarioRegistrado repetido crea un solo perfil de propietario", async () => {
    const idUsuario = `per-${randomUUID()}`;
    const idEvento = randomUUID();
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, new ServicioPushSimulado());
    const evento = crearEvento("UsuarioRegistrado", { idUsuario, nombre: "Dueño de prueba" }, idEvento, new Date().toISOString());
    try {
      await app.perfiles.consumirUsuarioRegistrado(evento);
      await app.perfiles.consumirUsuarioRegistrado(evento);
      const datos = await pool.query(
        `SELECT (SELECT count(*) FROM perfiles.propietarios WHERE id = $1) AS propietarios,
                (SELECT count(*) FROM compartido.eventos_procesados WHERE consumidor = 'perfiles' AND id_evento = $2) AS procesados`,
        [idUsuario, idEvento],
      );
      expect(datos.rows[0]).toEqual({ propietarios: "1", procesados: "1" });
    } finally {
      await pool.query("DELETE FROM compartido.eventos_procesados WHERE consumidor = 'perfiles' AND id_evento = $1", [idEvento]);
      await pool.query("DELETE FROM perfiles.propietarios WHERE id = $1", [idUsuario]);
      await app.pool.end();
    }
  });

  test("CA-NOT-01: el repositorio PostgreSQL guarda, actualiza, lista y elimina suscripciones", async () => {
    const idUsuario = `not-${randomUUID()}`;
    const endpoint = `https://push.example.test/${randomUUID()}`;
    const repo = new RepositorioSuscripcionesPushPg(pool);
    try {
      await repo.guardar(idUsuario, { endpoint, keys: { p256dh: "clave-publica-1", auth: "secreto-1" } });
      await repo.guardar(idUsuario, { endpoint, keys: { p256dh: "clave-publica-2", auth: "secreto-2" } });
      expect(await repo.listar(idUsuario)).toEqual([{ endpoint, keys: { p256dh: "clave-publica-2", auth: "secreto-2" } }]);
      await repo.eliminar(endpoint);
      expect(await repo.listar(idUsuario)).toEqual([]);
    } finally {
      await repo.eliminar(endpoint);
    }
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
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, { privada: claves.privateKey, publica: claves.publicKey }, new ServicioPushSimulado());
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
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, { privada: claves.privateKey, publica: claves.publicKey }, new ServicioPushSimulado());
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

  async function crearEventoNotificacion(idEvento: string): Promise<{ reportante: string; destinatario: string }> {
    const reportante = randomUUID();
    const destinatario = randomUUID();
    await pool.query(
      `INSERT INTO perfiles.propietarios (id, nombre, ubicacion, radio_km, alertas_activas)
       VALUES ($1, 'Vecina de prueba', ST_SetSRID(ST_MakePoint(-74.22, -13.16),4326)::geography, 5, TRUE)`,
      [destinatario],
    );
    await pool.query(
      `INSERT INTO compartido.bandeja_salida (id, tipo, datos, ocurrio_en, id_correlacion)
       VALUES ($1, 'MascotaPerdidaReportada', $2::jsonb, NOW(), $1)`,
      [idEvento, JSON.stringify({ idPropietario: reportante, nombreMascota: "Luna", latitud: -13.16, longitud: -74.22, radioKm: 5 })],
    );
    return { reportante, destinatario };
  }

  async function limpiarEventoNotificacion(idEvento: string, destinatario: string): Promise<void> {
    await pool.query("DELETE FROM compartido.eventos_procesados WHERE consumidor = $1 AND id_evento = $2", ["notificaciones", idEvento]);
    await pool.query("DELETE FROM compartido.bandeja_salida WHERE id = $1", [idEvento]);
    await pool.query("DELETE FROM perfiles.propietarios WHERE id = $1", [destinatario]);
  }

  test("CA-NOT-03: PostgreSQL registra un evento procesado y repetir el despacho no duplica envíos", async () => {
    const idEvento = randomUUID();
    const push = new ServicioPushSimulado();
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, push);
    const { destinatario } = await crearEventoNotificacion(idEvento);
    try {
      expect(await app.despachador.despacharPendientes()).toBe(1);
      expect(await app.despachador.despacharPendientes()).toBe(0);
      expect(await app.notificaciones.procesar({ id: idEvento, tipo: "MascotaPerdidaReportada", datos: { idPropietario: randomUUID(), nombreMascota: "Luna", latitud: -13.16, longitud: -74.22, radioKm: 5 }, ocurrioEn: new Date().toISOString() })).toBe(0);
      expect(push.enviados.map((e) => e.idUsuario)).toEqual([destinatario]);
      const procesado = await pool.query("SELECT 1 FROM compartido.eventos_procesados WHERE consumidor = $1 AND id_evento = $2", ["notificaciones", idEvento]);
      expect(procesado.rowCount).toBe(1);
    } finally {
      await limpiarEventoNotificacion(idEvento, destinatario);
      await app.pool.end();
    }
  });

  test("CA-NOT-04: PostgreSQL aplica retroceso exponencial y falla el evento tras cinco intentos", async () => {
    const idEvento = randomUUID();
    const push = new ServicioPushSimulado(true);
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, push);
    const { destinatario } = await crearEventoNotificacion(idEvento);
    try {
      await app.despachador.despacharPendientes();
      const primerIntento = await pool.query<{ intentos: number; estado: string; disponible_en: Date }>("SELECT intentos, estado, disponible_en FROM compartido.bandeja_salida WHERE id = $1", [idEvento]);
      expect(primerIntento.rows[0]).toMatchObject({ intentos: 1, estado: "pendiente" });
      expect(primerIntento.rows[0]!.disponible_en.getTime()).toBeGreaterThan(Date.now());
      for (let intento = 1; intento < 5; intento++) {
        await pool.query("UPDATE compartido.bandeja_salida SET disponible_en = NOW() - interval '1 second' WHERE id = $1", [idEvento]);
        await app.despachador.despacharPendientes();
      }
      const fallido = await pool.query<{ intentos: number; estado: string }>("SELECT intentos, estado FROM compartido.bandeja_salida WHERE id = $1", [idEvento]);
      expect(fallido.rows[0]).toEqual({ intentos: 5, estado: "fallido" });
    } finally {
      await limpiarEventoNotificacion(idEvento, destinatario);
      await app.pool.end();
    }
  });

  test("CA-NOT-05: tras detener y reiniciar el worker un evento pendiente se entrega sin pérdida", async () => {
    const idEvento = randomUUID();
    const pushCaido = new ServicioPushSimulado(true);
    const appCaido = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, pushCaido);
    const { destinatario } = await crearEventoNotificacion(idEvento);
    let appReiniciado: Awaited<ReturnType<typeof crearAplicacionPg>> | undefined;
    try {
      expect(await appCaido.despachador.despacharPendientes()).toBe(0);
      const pendiente = await pool.query("SELECT intentos, estado FROM compartido.bandeja_salida WHERE id = $1", [idEvento]);
      expect(pendiente.rows[0]).toEqual({ intentos: 1, estado: "pendiente" });
      await appCaido.pool.end();
      await pool.query("UPDATE compartido.bandeja_salida SET disponible_en = NOW() - interval '1 second' WHERE id = $1", [idEvento]);
      const pushRecuperado = new ServicioPushSimulado();
      appReiniciado = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, pushRecuperado);
      expect(await appReiniciado.despachador.despacharPendientes()).toBe(1);
      expect(pushRecuperado.enviados.map((e) => e.idUsuario)).toEqual([destinatario]);
    } finally {
      if (appReiniciado) await appReiniciado.pool.end();
      await limpiarEventoNotificacion(idEvento, destinatario);
      if (!appReiniciado) await appCaido.pool.end();
    }
  });

  test("CA-NOT-06: dos workers PostgreSQL concurrentes reclaman el evento sin duplicar el envío", async () => {
    const idEvento = randomUUID();
    class PushLento extends ServicioPushSimulado {
      override async enviar(idUsuario: string, titulo: string, cuerpo: string): Promise<void> {
        await new Promise((resolver) => setTimeout(resolver, 150));
        await super.enviar(idUsuario, titulo, cuerpo);
      }
    }
    const push = new PushLento();
    const appA = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, push);
    const appB = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, push);
    const { destinatario } = await crearEventoNotificacion(idEvento);
    try {
      const resultados = await Promise.all([appA.despachador.despacharPendientes(), appB.despachador.despacharPendientes()]);
      expect(resultados.reduce((total, actual) => total + actual, 0)).toBe(1);
      expect(push.enviados.map((e) => e.idUsuario)).toEqual([destinatario]);
    } finally {
      await limpiarEventoNotificacion(idEvento, destinatario);
      await appA.pool.end();
      await appB.pool.end();
    }
  });

  test("CA-PUB-06: una publicación en réplica A invalida el feed cacheado de la réplica B mediante NOTIFY", async () => {
    const idAutor = randomUUID(); const idLector = randomUUID();
    const servicio = new ServicioPushSimulado();
    const appA = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, servicio, { escucharInvalidaciones: true });
    const appB = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, servicio, { escucharInvalidaciones: true });
    let idMascota: string | undefined; let idPublicacion: string | undefined;
    try {
      await appA.perfiles.crearPropietario(idAutor, "Publicador de integración");
      idMascota = (await appA.perfiles.registrarMascota(idAutor, "Luna", "gato")).id;
      expect((await appA.publicaciones.controlador.postSeguir(idLector, idMascota)).estado).toBe(204);
      for (let intento = 0; intento < 100 && appB.publicaciones.cache.metricas().invalidaciones === 0; intento++)
        await new Promise((resolver) => setTimeout(resolver, 20));
      expect(appB.publicaciones.cache.metricas().invalidaciones).toBeGreaterThan(0);
      const inicial = await appB.publicaciones.controlador.getFeed(idLector, undefined, 20);
      expect((inicial.cuerpo as { publicaciones: unknown[] }).publicaciones).toHaveLength(0);
      expect(appB.publicaciones.cache.metricas().fallos).toBe(1);
      const invalidacionesPrevias = appB.publicaciones.cache.metricas().invalidaciones;

      const creada = await appA.publicaciones.controlador.postPublicacion(idAutor, { idMascota, texto: "Publicación desde A", medios: [] });
      expect(creada.estado).toBe(201);
      idPublicacion = (creada.cuerpo as { id: string }).id;
      for (let intento = 0; intento < 100 && appB.publicaciones.cache.metricas().invalidaciones <= invalidacionesPrevias; intento++)
        await new Promise((resolver) => setTimeout(resolver, 20));
      expect(appB.publicaciones.cache.metricas().invalidaciones).toBeGreaterThan(invalidacionesPrevias);
      const actualizado = await appB.publicaciones.controlador.getFeed(idLector, undefined, 20);
      expect((actualizado.cuerpo as { publicaciones: Array<{ id: string }> }).publicaciones.map((p) => p.id)).toEqual([idPublicacion]);
      expect(appB.publicaciones.cache.metricas().fallos).toBe(2);
    } finally {
      if (idPublicacion) await appA.pool.query("DELETE FROM compartido.bandeja_salida WHERE datos->>'idPublicacion' = $1", [idPublicacion]);
      if (idMascota) {
        await appA.pool.query("DELETE FROM publicaciones.seguimientos WHERE id_mascota = $1", [idMascota]);
        await appA.pool.query("DELETE FROM publicaciones.publicaciones WHERE id_mascota = $1", [idMascota]);
        await appA.pool.query("DELETE FROM perfiles.mascotas WHERE id = $1", [idMascota]);
      }
      await appA.pool.query("DELETE FROM perfiles.propietarios WHERE id = $1", [idAutor]);
      await appA.listenerCache?.cerrar();
      await appB.listenerCache?.cerrar();
      await appA.listenerMensajes?.cerrar();
      await appB.listenerMensajes?.cerrar();
      await appA.pool.end();
      await appB.pool.end();
    }
  });

  test("CA-SOC-05 y CA-SOC-06: persiste mensajes PostgreSQL y entrega notificaciones a participantes conectados", async () => {
    const idAna = randomUUID();
    const idLuis = randomUUID();
    const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, new ServicioPushSimulado(), { escucharMensajes: true });
    let idConversacion: string | undefined;
    let cancelarSuscripcion: (() => void) | undefined;
    try {
      await app.perfiles.crearPropietario(idAna, "Ana de integración");
      await app.perfiles.crearPropietario(idLuis, "Luis de integración");
      const inicio = await app.mensajeria.controlador.postConversacion(idAna, { idDestinatario: idLuis });
      expect(inicio.estado).toBe(200);
      idConversacion = (inicio.cuerpo as { id: string }).id;
      const entrega = new Promise<string>((resolver, rechazar) => {
        const timeout = setTimeout(() => rechazar(new Error("La notificación de PostgreSQL no llegó al destinatario.")), 4000);
        cancelarSuscripcion = app.mensajeria.suscribir(idLuis, (mensaje) => {
          clearTimeout(timeout);
          resolver(mensaje.contenido);
        });
      });
      const enviado = await app.mensajeria.controlador.postMensaje(idAna, idConversacion, { contenido: "Mensaje persistido" });
      expect(enviado.estado).toBe(201);
      expect(await entrega).toBe("Mensaje persistido");
      const historial = await app.mensajeria.controlador.getMensajes(idLuis, idConversacion, undefined, 30);
      expect(historial.cuerpo).toMatchObject({ mensajes: [{ contenido: "Mensaje persistido" }] });
    } finally {
      cancelarSuscripcion?.();
      if (idConversacion) await app.pool.query("DELETE FROM mensajeria.conversaciones WHERE id = $1", [idConversacion]);
      await app.pool.query("DELETE FROM perfiles.propietarios WHERE id = ANY($1::text[])", [[idAna, idLuis]]);
      await app.listenerMensajes?.cerrar();
      await app.pool.end();
    }
  }, 15_000);

  test("CA-PUB-04 y CA-PUB-05: PostgreSQL pagina por created_at e id sin repetir filas", async () => {
    const idAutor = randomUUID(); const idLector = randomUUID(); const idMascota = randomUUID();
    await pool.query("INSERT INTO perfiles.propietarios (id, nombre) VALUES ($1, 'Autor de cursor')", [idAutor]);
    await pool.query("INSERT INTO perfiles.mascotas (id, id_propietario, nombre, especie) VALUES ($1, $2, 'Luna', 'gato')", [idMascota, idAutor]);
    await pool.query("INSERT INTO publicaciones.seguimientos (id_seguidor, id_mascota) VALUES ($1, $2)", [idLector, idMascota]);
    const ids = [randomUUID(), randomUUID(), randomUUID()];
    try {
      for (const [index, id] of ids.entries()) await pool.query("INSERT INTO publicaciones.publicaciones (id, id_mascota, id_autor, texto, creado_en) VALUES ($1, $2, $3, $4, NOW() - ($5::integer * interval '1 second'))", [id, idMascota, idAutor, `publicación ${index}`, index]);
      const app = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, new ServicioPushSimulado());
      try {
        const p1 = await app.publicaciones.controlador.getFeed(idLector, undefined, 2);
        const pagina1 = p1.cuerpo as { publicaciones: Array<{ id: string }>; siguienteCursor: string };
        const p2 = await app.publicaciones.controlador.getFeed(idLector, pagina1.siguienteCursor, 2);
        const todos = [...pagina1.publicaciones, ...(p2.cuerpo as { publicaciones: Array<{ id: string }> }).publicaciones];
        expect(todos).toHaveLength(3);
        expect(new Set(todos.map((p) => p.id)).size).toBe(3);
      } finally { await app.pool.end(); }
    } finally {
      await pool.query("DELETE FROM publicaciones.seguimientos WHERE id_seguidor = $1 AND id_mascota = $2", [idLector, idMascota]);
      await pool.query("DELETE FROM publicaciones.publicaciones WHERE id_mascota = $1", [idMascota]);
      await pool.query("DELETE FROM perfiles.mascotas WHERE id = $1", [idMascota]);
      await pool.query("DELETE FROM perfiles.propietarios WHERE id = $1", [idAutor]);
    }
  });

  test("CA-ALE-10: el cambio de estado en réplica A invalida el estado público cacheado en réplica B", async () => {
    const id = randomUUID(); const idMascota = randomUUID(); const idPropietario = randomUUID();
    const servicio = new ServicioPushSimulado();
    const appA = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, servicio, { escucharInvalidaciones: true });
    const appB = await crearAplicacionPg(process.env.DATABASE_URL!, undefined, servicio, { escucharInvalidaciones: true });
    await pool.query(
      `INSERT INTO alertas.reportes (id, id_mascota, id_propietario, nombre_mascota, descripcion, ubicacion, radio_km, estado)
       VALUES ($1, $2, $3, 'Luna', 'texto privado', ST_SetSRID(ST_MakePoint(-74.22, -13.16),4326)::geography, 3, 'perdida')`,
      [id, idMascota, idPropietario],
    );
    try {
      expect((await appB.alertas.controlador.getEstado(id)).cuerpo).toMatchObject({ id, estado: "perdida" });
      expect((await appA.alertas.controlador.patchEstado(idPropietario, id, { estado: "encontrada" })).estado).toBe(200);
      for (let intento = 0; intento < 100 && appB.alertas.cacheEstado.metricas().invalidaciones === 0; intento++)
        await new Promise((resolver) => setTimeout(resolver, 20));
      expect(appB.alertas.cacheEstado.metricas().invalidaciones).toBeGreaterThan(0);
      expect((await appB.alertas.controlador.getEstado(id)).cuerpo).toMatchObject({ id, estado: "encontrada" });
    } finally {
      await pool.query("DELETE FROM compartido.bandeja_salida WHERE datos->>'idReporte' = $1", [id]);
      await pool.query("DELETE FROM alertas.reportes WHERE id = $1", [id]);
      await appA.listenerCache?.cerrar();
      await appB.listenerCache?.cerrar();
      await appA.listenerMensajes?.cerrar();
      await appB.listenerMensajes?.cerrar();
      await appA.pool.end();
      await appB.pool.end();
    }
  });
});
