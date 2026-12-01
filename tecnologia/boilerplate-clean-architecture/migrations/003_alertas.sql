CREATE SCHEMA IF NOT EXISTS alertas;

CREATE TABLE IF NOT EXISTS alertas.reportes (
  id TEXT PRIMARY KEY,
  id_mascota TEXT NOT NULL,
  id_propietario TEXT NOT NULL,
  nombre_mascota TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  ubicacion geography(Point, 4326) NOT NULL,
  radio_km DOUBLE PRECISION NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('perdida', 'avistada', 'encontrada')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  clave_idempotencia TEXT UNIQUE
);

CREATE INDEX IF NOT EXISTS idx_reportes_ubicacion_gist
  ON alertas.reportes USING GIST (ubicacion);

CREATE TABLE IF NOT EXISTS alertas.avistamientos (
  id TEXT PRIMARY KEY,
  id_reporte TEXT NOT NULL REFERENCES alertas.reportes(id) ON DELETE CASCADE,
  id_usuario TEXT NOT NULL,
  ubicacion geography(Point, 4326) NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_avistamientos_reporte
  ON alertas.avistamientos (id_reporte);
