CREATE SCHEMA IF NOT EXISTS notificaciones;

CREATE TABLE IF NOT EXISTS notificaciones.suscripciones_push (
  id_usuario TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  claves JSONB NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id_usuario, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_suscripciones_push_usuario
  ON notificaciones.suscripciones_push (id_usuario);

ALTER TABLE compartido.bandeja_salida
  ADD COLUMN IF NOT EXISTS disponible_en TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_bandeja_salida_disponibles
  ON compartido.bandeja_salida (disponible_en, creado_en)
  WHERE estado = 'pendiente';
