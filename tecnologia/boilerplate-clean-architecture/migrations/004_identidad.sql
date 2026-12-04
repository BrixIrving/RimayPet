CREATE SCHEMA IF NOT EXISTS identidad;

CREATE TABLE IF NOT EXISTS identidad.usuarios (
  id TEXT PRIMARY KEY,
  correo TEXT NOT NULL,
  correo_normalizado TEXT NOT NULL UNIQUE,
  contrasena_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'usuario' CHECK (rol IN ('usuario', 'moderador', 'administrador')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS identidad.tokens_renovacion (
  hash CHAR(64) PRIMARY KEY,
  familia TEXT NOT NULL,
  usuario_id TEXT NOT NULL REFERENCES identidad.usuarios(id) ON DELETE CASCADE,
  expira_en TIMESTAMPTZ NOT NULL,
  revocado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tokens_renovacion_familia
  ON identidad.tokens_renovacion (familia);
CREATE INDEX IF NOT EXISTS idx_tokens_renovacion_usuario
  ON identidad.tokens_renovacion (usuario_id);

CREATE TABLE IF NOT EXISTS identidad.limites_inicio_sesion (
  clave CHAR(64) PRIMARY KEY,
  intentos INTEGER NOT NULL CHECK (intentos > 0),
  vence_en TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_limites_inicio_sesion_vencimiento
  ON identidad.limites_inicio_sesion (vence_en);
