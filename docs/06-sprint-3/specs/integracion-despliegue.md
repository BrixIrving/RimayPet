# Especificación: integración y despliegue

Los criterios CA-INT-01 a CA-INT-10 describen la topología objetivo Oracle de dos servidores. No son evidencia de que esa topología esté activa. La topología B3 actual y sus límites se describen en `documentacion-y-repositorio.md`; la alternativa B3 no satisface por sí sola los criterios específicos de dos réplicas, Caddy y rollback Oracle.

Une la PWA, la API (dos réplicas), el worker y PostgreSQL en los dos servidores y automatiza el despliegue. Se **modifican** los archivos existentes de `tecnologia/boilerplate-clean-architecture/deploy/` y `.github/workflows/produccion.yml`.

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-INT-01 | Caddy sirve la PWA desde `/srv/web` con respaldo a `index.html` para las rutas de la aplicación y reenvía `/api/*`, `/ws`, `/docs*` y `/health/*` a las réplicas; `/metrics` no es público |
| CA-INT-02 | El dominio público responde por HTTPS con certificado válido emitido automáticamente |
| CA-INT-03 | Las respuestas de la API incluyen la cabecera `X-Replica-Id` (`a` o `b`) y el balanceador reparte las solicitudes entre las dos réplicas |
| CA-INT-04 | Los archivos Compose de los servidores A y B levantan todo y el despliegue con `up --wait` termina con los servicios sanos; el modo del respaldo es parametrizable (`BACKUP_MODE`, por defecto `oci`) |
| CA-INT-05 | El flujo de GitHub Actions compila la PWA, publica la imagen para Arm, despliega B y luego A, copia la PWA al servidor A, hace la prueba de humo y vuelve a la versión anterior si falla |
| CA-INT-06 | `verificar-despliegue.sh` pasa todos los pasos contra la URL pública |
| CA-INT-07 | El flujo completo funciona en producción: PWA → Caddy → API → PostgreSQL → bandeja de salida → worker (los registros del worker muestran el procesamiento del evento) |
| CA-INT-08 | (Opcional) El WebSocket de Mensajería funciona a través de Caddy (`wss`) |
| CA-INT-09 | No hay secretos en el repositorio ni en los registros del flujo |
| CA-INT-10 | El regreso a la versión anterior se comprueba con un despliegue defectuoso simulado (escenario EQ-09) |

## Plan técnico (cambios sobre lo existente)
| Archivo | Cambio |
|---|---|
| `deploy/Caddyfile.production` | Rutas explícitas para la API, `file_server` desde `/srv/web` con `try_files {path} /index.html` para lo demás, bloqueo de `/metrics` |
| `deploy/compose.server-a.yml` | Volumen de solo lectura `./web:/srv/web` en el servicio de Caddy |
| `deploy/compose.server-b.yml` | `BACKUP_MODE: ${BACKUP_MODE:-oci}` en vez de un valor fijo |
| `deploy/produccion.sh` | Copiar `frontend/dist` a `/opt/rimaypet/web` del servidor A antes de recargar Caddy |
| `.github/workflows/produccion.yml` | Trabajo que compila y prueba la PWA y la entrega como artefacto al paso de despliegue |
| `src/api.ts` (o middleware) | Cabecera `X-Replica-Id` con el valor de `REPLICA_ID` |
| `docker-compose.yml` (local) | Opcionalmente, servir la PWA para probar todo en local |

## Tareas técnicas
- [x] T-INT-01 Caddyfile de producción con la PWA y las rutas (CA-INT-01)
- [x] T-INT-02 Compose del servidor A con el volumen de la PWA
- [x] T-INT-03 Cabecera `X-Replica-Id` y prueba (CA-INT-03)
- [x] T-INT-04 `BACKUP_MODE` parametrizable en el Compose de B (CA-INT-04)
- [x] T-INT-05 `produccion.sh` copia la PWA (CA-INT-05)
- [x] T-INT-06 Flujo de GitHub Actions con la compilación de la PWA (CA-INT-05)
- [x] T-INT-07 Probar todo en local con `docker compose` antes del servidor
- [ ] T-INT-08 Primer despliegue real y `verificar-despliegue.sh` (CA-INT-02, 06, 07)
- [x] T-INT-09 Revisión de secretos antes de cada commit (CA-INT-09)
- [ ] T-INT-10 Simulacro de despliegue defectuoso y regreso (CA-INT-10)

## Variante B3: servicios gestionados sin servidores Oracle

La alternativa seleccionada usa Vercel para la PWA, Render para la API, Neon para PostgreSQL/PostGIS, Cloudflare R2 para medios y GitHub Actions para el worker programado. No sustituye criterios Oracle de dos réplicas, balanceo o rollback; registra una topología de demo diferente. El worker procesa eventos en ejecuciones periódicas y no garantiza entrega en tiempo real.

| ID | Criterio de aceptación |
|---|---|
| CA-B3-DEP-01 | `frontend/vercel.json` reescribe `/api/v1/*` y `/health/*` hacia el dominio Render elegido, manteniendo rutas same-origin en el navegador. |
| CA-B3-DEP-02 | La PWA Vercel y la API Render están accesibles con HTTPS; API y worker programado comparten Neon con PostGIS y procesan una alerta de extremo a extremo, con secretos fuera del repositorio. |
| CA-B3-DEP-03 | Una imagen se carga a Cloudflare R2 y se puede consultar desde la PWA; no se publican URLs, claves ni datos sensibles en GitHub. |
| CA-B3-DEP-04 | GitHub CI pasa antes de publicar cambios en los servicios de despliegue continuo. |

| Tarea | Estado |
|---|---|
| T-B3-DEP-01 Rewrites Vercel para Render y prueba Jest CA-B3-DEP-01 | [ ] |
| T-B3-DEP-02 Crear Neon, Render, R2 y Vercel; verificar CA-B3-DEP-02 y CA-B3-DEP-03 | [ ] |
| T-B3-DEP-03 Configurar despliegue continuo condicionado al CI CA-B3-DEP-04 | [ ] |
| T-B3-DEP-04 Ejecutar el worker una vez desde GitHub Actions programado | [ ] |
