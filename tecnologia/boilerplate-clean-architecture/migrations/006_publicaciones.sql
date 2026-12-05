CREATE SCHEMA IF NOT EXISTS publicaciones;

CREATE TABLE IF NOT EXISTS publicaciones.publicaciones (
  id TEXT PRIMARY KEY,
  id_mascota TEXT NOT NULL,
  id_autor TEXT NOT NULL,
  texto TEXT NOT NULL,
  medios JSONB NOT NULL DEFAULT '[]'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_publicaciones_feed_cursor
  ON publicaciones.publicaciones (id_mascota, creado_en DESC, id DESC);

CREATE TABLE IF NOT EXISTS publicaciones.seguimientos (
  id_seguidor TEXT NOT NULL,
  id_mascota TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id_seguidor, id_mascota)
);

CREATE INDEX IF NOT EXISTS idx_seguimientos_mascota
  ON publicaciones.seguimientos (id_mascota, id_seguidor);
