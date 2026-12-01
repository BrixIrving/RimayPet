CREATE SCHEMA IF NOT EXISTS perfiles;

CREATE TABLE IF NOT EXISTS perfiles.propietarios (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  ubicacion geography(Point, 4326),
  radio_km DOUBLE PRECISION NOT NULL DEFAULT 5,
  alertas_activas BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_propietarios_ubicacion_gist
  ON perfiles.propietarios USING GIST (ubicacion);

CREATE TABLE IF NOT EXISTS perfiles.mascotas (
  id TEXT PRIMARY KEY,
  id_propietario TEXT NOT NULL REFERENCES perfiles.propietarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  especie TEXT NOT NULL,
  raza TEXT,
  edad INTEGER
);

CREATE INDEX IF NOT EXISTS idx_mascotas_propietario
  ON perfiles.mascotas (id_propietario);
