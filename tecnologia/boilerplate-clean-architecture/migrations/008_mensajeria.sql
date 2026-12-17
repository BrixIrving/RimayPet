CREATE SCHEMA IF NOT EXISTS mensajeria;

CREATE TABLE IF NOT EXISTS mensajeria.conversaciones (
  id TEXT PRIMARY KEY,
  participante_a TEXT NOT NULL,
  participante_b TEXT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL,
  actualizado_en TIMESTAMPTZ NOT NULL,
  CHECK (participante_a < participante_b),
  UNIQUE (participante_a, participante_b)
);

CREATE INDEX IF NOT EXISTS idx_conversaciones_participante_a
  ON mensajeria.conversaciones (participante_a, actualizado_en DESC);
CREATE INDEX IF NOT EXISTS idx_conversaciones_participante_b
  ON mensajeria.conversaciones (participante_b, actualizado_en DESC);

CREATE TABLE IF NOT EXISTS mensajeria.mensajes (
  id TEXT PRIMARY KEY,
  id_conversacion TEXT NOT NULL REFERENCES mensajeria.conversaciones(id) ON DELETE CASCADE,
  id_remitente TEXT NOT NULL,
  contenido TEXT NOT NULL CHECK (char_length(contenido) BETWEEN 1 AND 2000),
  creado_en TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mensajes_conversacion_cursor
  ON mensajeria.mensajes (id_conversacion, creado_en DESC, id DESC);
