ALTER TABLE alertas.reportes
  DROP CONSTRAINT IF EXISTS reportes_clave_idempotencia_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_reportes_propietario_idempotencia
  ON alertas.reportes (id_propietario, clave_idempotencia)
  WHERE clave_idempotencia IS NOT NULL;
