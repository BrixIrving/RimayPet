# Despliegue productivo y recuperación

La topología separa los dos hosts conforme a ADR-005/010: el servidor A corre API A, Caddy y worker; el servidor B corre API B, PostgreSQL/PostGIS y el programador de respaldos. Caddy obtiene HTTPS para `ORACLE_DOMAIN` y enruta HTTP y WebSocket. Las imágenes Arm64 se etiquetan por SHA.

## Preparación única de los hosts

- Instala Docker Engine y Compose v2 en ambos hosts Arm64; crea `/opt/rimaypet` escribible por `ORACLE_USER`.
- Crea `/etc/rimaypet/app.env` con permisos `0600`, basándote en `app.env.servidor-a.example` y `app.env.servidor-b.example`. Ambos archivos usan `NODE_ENV=production`, las mismas claves `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY`, `WORKER_INTERVAL_MS=1000`, `MEDIA_ADAPTER=local`, `PUSH_SIMULADO=true` y `PUSH_SIMULADO_FALLA=false`. En A configura `DATABASE_URL` con la IP privada de B; en B configura `POSTGRES_PASSWORD` y `DATABASE_URL` con host `postgres`. Reemplaza los marcadores de contraseña, IP y dominio por valores reales.
- Con `PUSH_SIMULADO=true` (modo documentado en las plantillas), las claves VAPID vacías son aceptables. Si cambias a `PUSH_SIMULADO=false`, configura `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY`; reemplaza el `VAPID_SUBJECT` de ejemplo por un contacto real con formato `mailto:`.
- Para el adaptador de medios `MEDIA_ADAPTER=local`, configura `MEDIA_LOCAL_SECRET` y `MEDIA_PUBLIC_BASE_URL` con el dominio real. Si se cambia a `r2`, configura también `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y, opcionalmente, `R2_REGION` y `R2_PUBLIC_BASE_URL`.
- Las variables `BACKUP_MODE`, `IMAGE`, `DOMAIN`, `API_B_PRIVATE_IP`, `DB_PRIVATE_IP` y `APP_ENV_FILE` son de Compose/despliegue; no son valores de la aplicación en `app.env`. El script las escribe en `/opt/rimaypet/.deploy.env`. `BACKUP_MODE` acepta `oci` o `local` y su valor predeterminado es `oci`, igual que el comportamiento actual. Para elegir `local`, ejecuta el script con `BACKUP_MODE=local`; para omitirlo, no definas la variable.
- En modo `oci`, agrega al `app.env` del servidor B `OCI_OBJECT_STORAGE_ENDPOINT`, `OCI_BUCKET`, `OCI_REGION`, `OCI_ACCESS_KEY_ID` y `OCI_SECRET_ACCESS_KEY`; `OCI_BACKUP_PREFIX` es opcional y por defecto es `rimaypet`. En modo `local` no hacen falta credenciales OCI; los respaldos quedan en el volumen `pgbackups` del servidor B.
- Crea un bucket privado de Oracle Object Storage, usa un Customer Secret Key compatible con S3 y aplica una regla de ciclo de vida para borrar `rimaypet/` al cumplir 30 días.
- Configura DNS del dominio hacia A. Permite TCP 80/443 desde Internet hacia A; TCP 3000 de A a la IP privada de B; y TCP 5432 solo desde las IP privadas A/B hacia B. No publiques PostgreSQL en Internet.
- Configura los GitHub secrets `ORACLE_HOST_A`, `ORACLE_HOST_B`, `ORACLE_USER`, `ORACLE_SSH_PRIVATE_KEY`, `ORACLE_KNOWN_HOSTS` (fingerprints obtenidos y verificados por el operador), `GHCR_PULL_TOKEN`; variables `ORACLE_PRODUCTION_ENABLED=true`, `ORACLE_DOMAIN`, `ORACLE_API_B_PRIVATE_IP`, `ORACLE_DB_PRIVATE_IP`.

## Despliegue

El workflow reutiliza CI, construye y prueba `frontend/`, y publica `frontend/dist/` como artefacto `pwa-dist`. El job de despliegue descarga ese artefacto en `frontend/dist` y ejecuta `deploy/produccion.sh` desde `tecnologia/boilerplate-clean-architecture`. El script requiere que `frontend/dist` exista; copia su contenido a `/opt/rimaypet/web` del servidor A antes de recargar Caddy, de modo que la PWA esté disponible cuando se actualicen los servicios. En B espera a que PostgreSQL y la API estén saludables, luego inicia el servicio de respaldo sin bloquear el despliegue mientras se genera el primer dump; la salud del respaldo se verifica de forma independiente mediante su comprobación de RPO. Después despliega A y verifica readiness en B y HTTPS en el dominio. Si el smoke check falla y hay una imagen anterior, restaura su SHA en ambos hosts. El primer despliegue no tiene imagen anterior a la cual volver.

El script conserva `BACKUP_MODE=oci` si no se define. Para seleccionar el almacenamiento local, invócalo con `BACKUP_MODE=local bash deploy/produccion.sh`. El modo `local` es útil para comprobaciones o almacenamiento en el volumen del servidor B; no sustituye la copia externa requerida para recuperación ante pérdida del host.

## Respaldo y RPO

El servicio de B ejecuta `pg_dump -Fc` al arrancar y cada 23 horas; si falla, reintenta en 15 minutos. La imagen `Dockerfile.respaldo` instala `pg_dump` 19 y ejecuta el servicio con Node.js 24. En modo `oci`, publica `latest.json` en Object Storage solo después de que el objeto del dump fue aceptado; la comprobación de salud valida la antigüedad del manifiesto y que el objeto remoto exista con el tamaño esperado. En modo `local`, conserva los dumps en el volumen `pgbackups` durante 7 días y verifica el manifiesto y el tamaño del archivo. El objetivo es mantener un respaldo confirmado de menos de 24 horas; se puede comprobar con `node scripts/verificar-rpo.mjs` dentro del contenedor `respaldo`. La retención remota depende de la regla de ciclo de vida del bucket.

Los archivos y procedimientos son reproducibles. Despliegue real, DNS/HTTPS público, rollback por fallo, ciclo de vida remoto, restauración desde Object Storage y RPO de producción requieren hosts, dominio y credenciales productivas provisionadas; este repositorio no los considera verificados.
