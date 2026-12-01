CREATE EXTENSION IF NOT EXISTS postgis;

CREATE SCHEMA IF NOT EXISTS compartido;
CREATE SCHEMA IF NOT EXISTS identidad;
CREATE SCHEMA IF NOT EXISTS perfiles;
CREATE SCHEMA IF NOT EXISTS publicaciones;
CREATE SCHEMA IF NOT EXISTS mensajeria;
CREATE SCHEMA IF NOT EXISTS alertas;
CREATE SCHEMA IF NOT EXISTS notificaciones;

CREATE TABLE IF NOT EXISTS compartido.migraciones (
  nombre TEXT PRIMARY KEY,
  aplicado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS compartido.bandeja_salida (
  id TEXT PRIMARY KEY,
  tipo TEXT NOT NULL,
  datos JSONB NOT NULL,
  ocurrio_en TIMESTAMPTZ NOT NULL,
  id_correlacion TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'procesado', 'fallido')),
  intentos INTEGER NOT NULL DEFAULT 0,
  ultimo_error TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  procesado_en TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bandeja_salida_pendientes
  ON compartido.bandeja_salida (estado, creado_en)
  WHERE estado = 'pendiente';

CREATE TABLE IF NOT EXISTS compartido.eventos_procesados (
  consumidor TEXT NOT NULL,
  id_evento TEXT NOT NULL,
  procesado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (consumidor, id_evento)
);
