import { createHash } from "node:crypto";
import type { Pool } from "pg";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import type { DatosRenovacion, LimitadorInicioSesion, RepositorioTokensRenovacion, RepositorioUsuarios, ResultadoRotacion } from "../aplicacion/ports.ts";
import { Usuario } from "../dominio/usuario.ts";

interface FilaUsuario { id: string; correo: string; contrasena_hash: string; rol: Usuario["rol"]; creado_en: Date | string; }
function usuario(f: FilaUsuario): Usuario { return new Usuario({ id: f.id, correo: f.correo, hashContrasena: f.contrasena_hash, rol: f.rol, creadoEn: f.creado_en instanceof Date ? f.creado_en.toISOString() : f.creado_en }); }

/** Adaptador PostgreSQL propietario del esquema identidad. */
export class RepositorioUsuariosPg implements RepositorioUsuarios {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  async guardar(u: Usuario, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioUsuariosPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(`INSERT INTO identidad.usuarios (id, correo, correo_normalizado, contrasena_hash, rol, creado_en) VALUES ($1, $2, $3, $4, $5, $6)`, [u.id, u.correo.valor, u.correo.valor, u.hashContrasena, u.rol, u.creadoEn]);
  }
  async actualizarCorreo(id: string, correo: string, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioUsuariosPg requiere una UnidadDeTrabajo PostgreSQL.");
    const resultado = await tx.consulta(`UPDATE identidad.usuarios SET correo = $2, correo_normalizado = $3 WHERE id = $1`, [id, correo, correo.toLowerCase()]);
    if (resultado.rows.length === 0) {
      const existe = await tx.consulta(`SELECT id FROM identidad.usuarios WHERE id = $1`, [id]);
      if (existe.rows.length === 0) throw new Error("El usuario no existe.");
    }
  }
  async actualizarContrasena(id: string, hashContrasena: string, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioUsuariosPg requiere una UnidadDeTrabajo PostgreSQL.");
    const resultado = await tx.consulta(`UPDATE identidad.usuarios SET contrasena_hash = $2 WHERE id = $1 RETURNING id`, [id, hashContrasena]);
    if (resultado.rows.length === 0) throw new Error("El usuario no existe.");
  }
  async buscarPorCorreo(correo: string): Promise<Usuario | null> {
    const r = await this.#pool.query<FilaUsuario>(`SELECT id, correo, contrasena_hash, rol, creado_en FROM identidad.usuarios WHERE correo_normalizado = $1`, [correo.toLowerCase()]);
    return r.rows[0] ? usuario(r.rows[0]) : null;
  }
  async buscarPorId(id: string): Promise<Usuario | null> {
    const r = await this.#pool.query<FilaUsuario>(`SELECT id, correo, contrasena_hash, rol, creado_en FROM identidad.usuarios WHERE id = $1`, [id]);
    return r.rows[0] ? usuario(r.rows[0]) : null;
  }
}

interface FilaRenovacion { familia: string; usuario_id: string; expira_en: Date | string; revocado: boolean; }
export class RepositorioTokensRenovacionPg implements RepositorioTokensRenovacion {
  async crear(d: DatosRenovacion, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioTokensRenovacionPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(`INSERT INTO identidad.tokens_renovacion (hash, familia, usuario_id, expira_en, revocado) VALUES ($1, $2, $3, $4, FALSE)`, [d.hash, d.familia, d.usuarioId, d.expiraEn]);
  }
  async rotar(hashAnterior: string, nuevo: { hash: string; expiraEn: string }, ahora: string, tx: ContextoTx): Promise<ResultadoRotacion> {
    if (!tx.consulta) throw new Error("RepositorioTokensRenovacionPg requiere una UnidadDeTrabajo PostgreSQL.");
    const q = await tx.consulta<FilaRenovacion>(`SELECT familia, usuario_id, expira_en, revocado FROM identidad.tokens_renovacion WHERE hash = $1 FOR UPDATE`, [hashAnterior]);
    const previo = q.rows[0];
    if (!previo) return { estado: "invalido" };
    if (previo.revocado) {
      await tx.consulta(`UPDATE identidad.tokens_renovacion SET revocado = TRUE WHERE familia = $1`, [previo.familia]);
      return { estado: "reutilizado" };
    }
    if (Date.parse(previo.expira_en instanceof Date ? previo.expira_en.toISOString() : previo.expira_en) <= Date.parse(ahora)) return { estado: "invalido" };
    await tx.consulta(`UPDATE identidad.tokens_renovacion SET revocado = TRUE WHERE hash = $1`, [hashAnterior]);
    await tx.consulta(`INSERT INTO identidad.tokens_renovacion (hash, familia, usuario_id, expira_en, revocado) VALUES ($1, $2, $3, $4, FALSE)`, [nuevo.hash, previo.familia, previo.usuario_id, nuevo.expiraEn]);
    return { estado: "rotado", usuarioId: previo.usuario_id };
  }
  async revocar(hash: string, _ahora: string, tx: ContextoTx): Promise<boolean> {
    if (!tx.consulta) throw new Error("RepositorioTokensRenovacionPg requiere una UnidadDeTrabajo PostgreSQL.");
    const r = await tx.consulta(`UPDATE identidad.tokens_renovacion SET revocado = TRUE WHERE hash = $1 AND revocado = FALSE RETURNING hash`, [hash]);
    return r.rows.length > 0;
  }
  async revocarTokensDeUsuario(id: string, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioTokensRenovacionPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(`UPDATE identidad.tokens_renovacion SET revocado = TRUE WHERE usuario_id = $1 AND revocado = FALSE`, [id]);
  }
}

/** Rate limit persistente entre réplicas. La clave guarda solo el hash de correo e IP. */
export class LimitadorInicioSesionPg implements LimitadorInicioSesion {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  #clave(correo: string, ip: string): string { return createHash("sha256").update(`${correo.toLowerCase()}\n${ip}`).digest("hex"); }
  async registrarIntento(correo: string, ip: string, ahora: string): Promise<number> {
    const r = await this.#pool.query<{ intentos: number }>(
      `INSERT INTO identidad.limites_inicio_sesion (clave, intentos, vence_en) VALUES ($1, 1, $2::timestamptz + INTERVAL '15 minutes')
       ON CONFLICT (clave) DO UPDATE SET
         intentos = CASE WHEN identidad.limites_inicio_sesion.vence_en <= $2::timestamptz THEN 1 ELSE identidad.limites_inicio_sesion.intentos + 1 END,
         vence_en = CASE WHEN identidad.limites_inicio_sesion.vence_en <= $2::timestamptz THEN $2::timestamptz + INTERVAL '15 minutes' ELSE identidad.limites_inicio_sesion.vence_en END
       RETURNING intentos`,
      [this.#clave(correo, ip), ahora],
    );
    return r.rows[0]!.intentos;
  }
  async reiniciar(correo: string, ip: string): Promise<void> { await this.#pool.query(`DELETE FROM identidad.limites_inicio_sesion WHERE clave = $1`, [this.#clave(correo, ip)]); }
}
