DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'usuario_a'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'participante_a'
  ) THEN
    ALTER TABLE mensajeria.conversaciones RENAME COLUMN usuario_a TO participante_a;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'usuario_b'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'participante_b'
  ) THEN
    ALTER TABLE mensajeria.conversaciones RENAME COLUMN usuario_b TO participante_b;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'creada_en'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'creado_en'
  ) THEN
    ALTER TABLE mensajeria.conversaciones RENAME COLUMN creada_en TO creado_en;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'actualizada_en'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'conversaciones' AND column_name = 'actualizado_en'
  ) THEN
    ALTER TABLE mensajeria.conversaciones RENAME COLUMN actualizada_en TO actualizado_en;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'conversacion_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'id_conversacion'
  ) THEN
    ALTER TABLE mensajeria.mensajes RENAME COLUMN conversacion_id TO id_conversacion;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'remitente_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'id_remitente'
  ) THEN
    ALTER TABLE mensajeria.mensajes RENAME COLUMN remitente_id TO id_remitente;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'destinatario_id'
  ) THEN
    ALTER TABLE mensajeria.mensajes ALTER COLUMN destinatario_id DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'mensajeria' AND table_name = 'mensajes' AND column_name = 'clave_idempotencia'
  ) THEN
    ALTER TABLE mensajeria.mensajes ALTER COLUMN clave_idempotencia DROP NOT NULL;
  END IF;
END $$;
