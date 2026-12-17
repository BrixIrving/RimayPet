# Procedimiento de despliegue

Este procedimiento describe la topología B3 usada por la demo pública: PWA en Vercel, API en Render, PostgreSQL/PostGIS en Neon, medios en Cloudflare R2 y worker periódico en GitHub Actions. Los nombres de planes, regiones y recursos que dependen de consola se deben completar, no inferir.

Para los detalles de preparación de cuentas y configuración de cada panel, consulta la [guía B3](DESPLIEGUE-B3-RENDER-VERCEL.md). La guía [Oracle paso a paso](GUIA-ORACLE-PASO-A-PASO.md) y [operación de producción](../../tecnologia/boilerplate-clean-architecture/deploy/OPERACION-PRODUCCION.md) describen una ruta alternativa, no la topología activa de la demo.

## Requisitos

- Acceso de mantenimiento al repositorio GitHub y a los proyectos de Vercel, Render, Neon y Cloudflare R2.
- Node.js 24 para validaciones locales.
- Secretos creados en los paneles de los proveedores; no escribirlos en el repositorio ni en esta guía.
- Confirmar antes del despliegue los planes, regiones, límites de recursos, dominio y retención: [COMPLETAR].

## 1. Base de datos Neon

1. Usa el proyecto PostgreSQL configurado para RimayPet y confirma que PostGIS está disponible.
2. Aplica las migraciones del backend siguiendo el arranque documentado de la API.
3. Configura la conexión TLS como `DATABASE_URL` en Render.
4. Crea el secreto de Actions `NEON_DATABASE_URL` para el worker. No copies el valor de conexión en documentación, logs o commits.
5. Anota en [ARQUITECTURA-IMPLEMENTADA.md](ARQUITECTURA-IMPLEMENTADA.md) la región, versión, recursos y plan observados: [COMPLETAR].

## 2. Medios Cloudflare R2

1. Confirma el bucket `rimaypet-media` o registra el nombre real: [COMPLETAR].
2. Crea credenciales S3 con permisos limitados al bucket.
3. Configura en Render `MEDIA_ADAPTER=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_PUBLIC_BASE_URL`.
4. Guarda las claves únicamente como variables protegidas del servicio. No pegues la URL de acceso ni las credenciales en capturas o archivos de seguimiento.

## 3. API en Render

1. Importa el repositorio `BrixIrving/RimayPet` y usa el Blueprint raíz `render.yaml`.
2. Verifica que el servicio `rimaypet-api` construye desde `tecnologia/boilerplate-clean-architecture/Dockerfile` y mantiene `/health/ready` como health check.
3. Configura `DATABASE_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, las variables de R2, `MEDIA_ADAPTER=r2` y las variables de push simuladas como secretos/configuración del servicio.
4. Confirma en la consola la región, plan, número de instancias, recursos y dominio asignado: [COMPLETAR].
5. Comprueba el health check y Swagger en el dominio real del servicio (`/health/ready` y `/docs`).

## 4. PWA en Vercel

1. Importa el repositorio con `frontend` como *Root Directory*.
2. Configura instalación con `npm ci`, construcción con `npm run build` y salida `dist`.
3. Confirma que `frontend/vercel.json` apunta a la URL Render vigente para `/api/v1/*` y `/health/*`.
4. Mantén el `ignoreCommand` que verifica los checks del commit. Confirma en el panel el dominio y el plan activos: [COMPLETAR].
5. Abre la PWA y confirma HTTPS, carga de recursos, inicio de sesión y rutas de API.

## 5. Worker y CI

1. Añade `NEON_DATABASE_URL` como secreto del repositorio en GitHub Actions.
2. Confirma que `worker-programado.yml` está habilitado. El cron está configurado cada cinco minutos y también admite `workflow_dispatch`; cada ejecución procesa una sola pasada y termina.
3. Verifica que `ci.yml` pasa antes de aceptar cambios. Render espera checks exitosos según `render.yaml`; el `ignoreCommand` de Vercel también espera los checks.
4. `produccion.yml` construye imágenes Arm64 y las publica en GHCR. El job Oracle es opcional y solo se ejecuta con `ORACLE_PRODUCTION_ENABLED=true`; no lo actives sin hosts y autorización confirmados.

## 6. Verificación y recuperación

Registra fecha UTC, commit, URL y resultado en `docs/06-sprint-3/evidencias/`. Para una comprobación de lectura usa `GET /`, `GET /health/live` y `GET /health/ready`; registra el estado HTTP real, sin copiar cuerpos que contengan información sensible.

[`verificar-despliegue.sh`](../../tecnologia/boilerplate-clean-architecture/deploy/verificar-despliegue.sh) crea datos de prueba (cuenta, ubicación, mascota y alerta), por lo que modifica el entorno. Ejecútalo únicamente con autorización explícita, una cuenta/datos de prueba y una ventana de mantenimiento apropiada. No se ejecutó en la revisión documental.

Los pasos y tiempos de rollback propios de los paneles activos, así como la ejecución completa de una alerta y su evento en el worker, requieren verificación en esos servicios: **[COMPLETAR]**. La recuperación Oracle documentada en [`produccion.sh`](../../tecnologia/boilerplate-clean-architecture/deploy/produccion.sh) no aplica al B3 salvo que se habilite expresamente esa ruta.
