# Especificación: integración y despliegue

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
- [ ] T-INT-04 `BACKUP_MODE` parametrizable en el Compose de B (CA-INT-04)
- [ ] T-INT-05 `produccion.sh` copia la PWA (CA-INT-05)
- [ ] T-INT-06 Flujo de GitHub Actions con la compilación de la PWA (CA-INT-05)
- [x] T-INT-07 Probar todo en local con `docker compose` antes del servidor
- [ ] T-INT-08 Primer despliegue real y `verificar-despliegue.sh` (CA-INT-02, 06, 07)
- [x] T-INT-09 Revisión de secretos antes de cada commit (CA-INT-09)
- [ ] T-INT-10 Simulacro de despliegue defectuoso y regreso (CA-INT-10)
