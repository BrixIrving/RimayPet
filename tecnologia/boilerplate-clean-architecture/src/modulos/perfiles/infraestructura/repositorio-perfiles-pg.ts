import type { Pool } from "pg";
import { Mascota, Propietario } from "../dominio/propietario.ts";
import { RadioAlerta } from "../dominio/radio-alerta.ts";
import type { RepositorioPerfiles } from "../aplicacion/ports/repositorio-perfiles.ts";

interface FilaPropietario { id: string; nombre: string; foto_url: string | null; latitud: number | null; longitud: number | null; radio_km: number; alertas_activas: boolean; }
interface FilaMascota { id: string; nombre: string; id_propietario: string; especie: string; }
function propietario(f: FilaPropietario): Propietario {
  const p = new Propietario(f.id, f.nombre);
  p.fotoUrl = f.foto_url ?? undefined;
  if (f.latitud !== null && f.longitud !== null) p.fijarUbicacion(f.latitud, f.longitud, f.radio_km);
  else p.radio = new RadioAlerta(f.radio_km);
  p.alertasActivas = f.alertas_activas;
  return p;
}

/** Repositorio PostgreSQL del esquema perfiles. */
export class RepositorioPerfilesPg implements RepositorioPerfiles {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }
  async guardarPropietario(p: Propietario): Promise<void> {
    await this.#pool.query(
      `INSERT INTO perfiles.propietarios (id, nombre, foto_url, ubicacion, radio_km, alertas_activas)
       VALUES ($1, $2, $3, CASE WHEN $4::double precision IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint($5, $4), 4326)::geography END, $6, $7)
       ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, foto_url = EXCLUDED.foto_url, ubicacion = EXCLUDED.ubicacion, radio_km = EXCLUDED.radio_km, alertas_activas = EXCLUDED.alertas_activas`,
      [p.id, p.nombre, p.fotoUrl ?? null, p.latitud ?? null, p.longitud ?? null, p.radio.km, p.alertasActivas],
    );
  }
  async crearPropietarioSiNoExiste(p: Propietario): Promise<void> {
    await this.#pool.query(
      `INSERT INTO perfiles.propietarios (id, nombre) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
      [p.id, p.nombre],
    );
  }
  async buscarPropietario(id: string): Promise<Propietario | null> {
    const r = await this.#pool.query<FilaPropietario>(`SELECT id, nombre, foto_url, ST_Y(ubicacion::geometry) AS latitud, ST_X(ubicacion::geometry) AS longitud, radio_km, alertas_activas FROM perfiles.propietarios WHERE id = $1`, [id]);
    return r.rows[0] ? propietario(r.rows[0]) : null;
  }
  async guardarMascota(m: Mascota): Promise<void> {
    await this.#pool.query(`INSERT INTO perfiles.mascotas (id, id_propietario, nombre, especie) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO UPDATE SET id_propietario = EXCLUDED.id_propietario, nombre = EXCLUDED.nombre, especie = EXCLUDED.especie`, [m.id, m.idPropietario, m.nombre, m.especie]);
  }
  async buscarMascota(id: string): Promise<Mascota | null> {
    const r = await this.#pool.query<FilaMascota>(`SELECT id, id_propietario, nombre, especie FROM perfiles.mascotas WHERE id = $1`, [id]);
    const f = r.rows[0];
    return f ? new Mascota(f.id, f.nombre, f.id_propietario, f.especie) : null;
  }
  async listarMascotasPorPropietario(idPropietario: string): Promise<Mascota[]> {
    const r = await this.#pool.query<FilaMascota>(
      `SELECT id, id_propietario, nombre, especie FROM perfiles.mascotas WHERE id_propietario = $1 ORDER BY nombre ASC, id ASC`,
      [idPropietario],
    );
    return r.rows.map((f) => new Mascota(f.id, f.nombre, f.id_propietario, f.especie));
  }
  async listarMascotasPublicas() {
    const r = await this.#pool.query<{ id: string; nombre: string; especie: string; id_propietario: string; nombre_propietario: string; foto_propietario_url: string | null }>(
      `SELECT m.id, m.nombre, m.especie, p.id AS id_propietario, p.nombre AS nombre_propietario, p.foto_url AS foto_propietario_url
       FROM perfiles.mascotas m
       INNER JOIN perfiles.propietarios p ON p.id = m.id_propietario
       ORDER BY m.nombre ASC, m.id ASC`,
    );
    return r.rows.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      especie: f.especie,
      idPropietario: f.id_propietario,
      nombrePropietario: f.nombre_propietario,
      ...(f.foto_propietario_url ? { fotoPropietarioUrl: f.foto_propietario_url } : {}),
    }));
  }
  async propietariosCercanos(latitud: number, longitud: number, radioKm: number): Promise<Propietario[]> {
    const r = await this.#pool.query<FilaPropietario>(
      `SELECT p.id, p.nombre, p.foto_url, ST_Y(p.ubicacion::geometry) AS latitud, ST_X(p.ubicacion::geometry) AS longitud, p.radio_km, p.alertas_activas
       FROM perfiles.propietarios p
       WHERE p.alertas_activas = TRUE AND p.ubicacion IS NOT NULL
         AND ST_DWithin(p.ubicacion, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, LEAST($3, p.radio_km) * 1000)`,
      [longitud, latitud, radioKm],
    );
    return r.rows.map(propietario);
  }
}
