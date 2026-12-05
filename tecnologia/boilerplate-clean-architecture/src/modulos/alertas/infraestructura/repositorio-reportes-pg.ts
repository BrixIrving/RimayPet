import type { Pool } from "pg";
import { ReporteMascotaPerdida } from "../dominio/reporte.ts";
import type { RepositorioReportes } from "../aplicacion/ports.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

interface FilaReporte { id: string; id_mascota: string; id_propietario: string; nombre_mascota: string; descripcion: string; latitud: number; longitud: number; radio_km: number; estado: "perdida" | "avistada" | "encontrada"; }
function mapear(f: FilaReporte): ReporteMascotaPerdida {
  const r = ReporteMascotaPerdida.crear({ id: f.id, idMascota: f.id_mascota, idPropietario: f.id_propietario, nombreMascota: f.nombre_mascota, descripcion: f.descripcion, latitud: f.latitud, longitud: f.longitud, radioKm: f.radio_km });
  if (f.estado !== "perdida") r.cambiarEstado(f.estado);
  return r;
}
const columnas = `id, id_mascota, id_propietario, nombre_mascota, descripcion, ST_Y(ubicacion::geometry) AS latitud, ST_X(ubicacion::geometry) AS longitud, radio_km, estado`;

/** Repositorio PostgreSQL de Alertas; escrituras usan el cliente de la UoW activa. */
export class RepositorioReportesPg implements RepositorioReportes {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  async guardar(r: ReporteMascotaPerdida, tx: ContextoTx, claveIdempotencia?: string): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioReportesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(
      `INSERT INTO alertas.reportes (id, id_mascota, id_propietario, nombre_mascota, descripcion, ubicacion, radio_km, estado, clave_idempotencia)
       VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326)::geography, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET descripcion = EXCLUDED.descripcion, ubicacion = EXCLUDED.ubicacion, radio_km = EXCLUDED.radio_km, estado = EXCLUDED.estado`,
      [r.id, r.idMascota, r.idPropietario, r.nombreMascota, r.descripcion, r.ubicacion.longitud, r.ubicacion.latitud, r.radio.km, r.estado, claveIdempotencia ?? null],
    );
  }
  async buscarPorClaveIdempotencia(idPropietario: string, clave: string): Promise<ReporteMascotaPerdida | null> {
    const q = await this.#pool.query<FilaReporte>(`SELECT ${columnas} FROM alertas.reportes WHERE id_propietario = $1 AND clave_idempotencia = $2`, [idPropietario, clave]);
    return q.rows[0] ? mapear(q.rows[0]) : null;
  }
  async buscarPorId(id: string): Promise<ReporteMascotaPerdida | null> {
    const q = await this.#pool.query<FilaReporte>(`SELECT ${columnas} FROM alertas.reportes WHERE id = $1`, [id]);
    return q.rows[0] ? mapear(q.rows[0]) : null;
  }
  async registrarAvistamiento(d: { id: string; idReporte: string; idUsuario: string; latitud: number; longitud: number }, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioReportesPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(`INSERT INTO alertas.avistamientos (id, id_reporte, id_usuario, ubicacion) VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography)`, [d.id, d.idReporte, d.idUsuario, d.longitud, d.latitud]);
  }
}
