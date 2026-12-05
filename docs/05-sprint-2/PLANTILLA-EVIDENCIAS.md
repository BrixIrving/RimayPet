# Evidencias del Sprint 2: escenarios de calidad

Resultados observados el 2026-12-05. Las salidas completas están enlazadas desde `evidencias/`; no se extrapolan métricas que las herramientas no reportaron. Los procedimientos reproducibles y las precondiciones están en [P9-PROCEDIMIENTOS.md](P9-PROCEDIMIENTOS.md).

## Entorno de las pruebas

| Dato | Valor observado |
|---|---|
| Fecha | 2026-12-05 (hora local America/Lima en salida Docker; hora del host no registrada de forma consistente) |
| Máquina que ejecuta la aplicación | Host Windows con Docker Desktop, arquitectura `desktop-linux`; la carga k6 previa corrió en la misma máquina que la API local. Modelo de CPU y memoria total del host no registrados en las salidas existentes. |
| Máquina que ejecuta k6 | La misma máquina que la API local (P8); esa medición no es concluyente para producción. |
| Límites configurados | Compose declara API A 0,6 CPU/1536 MB, API B 0,3 CPU/1536 MB, PostgreSQL 0,6 CPU/3 GB; worker 0,2 CPU/512 MB. En la inspección solo estaba activo PostgreSQL. |
| Versiones | Node v24.11.0, npm 11.6.1; PostgreSQL 19.0 y PostGIS 3.7.0 en la evidencia P7; k6 no quedó en el PATH al revisar EQs (se reutiliza salida P8 ya guardada). |
| Commit probado | `4b3f3b7` (HEAD al iniciar la revisión P9). |
| Estado de servicios Docker inicial | En primera inspección P9 solo estaba PostgreSQL activo; las fallas EQ-04 se ejecutaron posteriormente tras levantar el stack. |
| Revisión Docker posterior | 2026-12-05: Docker client/server 29.10.1, Linux amd64; Compose válido; api-a, api-b y PostgreSQL saludables; Caddy y worker activos; `/health/live` y `/health/ready` devolvieron 200; 7 migraciones registradas. Caddy publicado en 8081 porque 8080 está ocupado. |

## Escenarios EQ-01 a EQ-10

| Escenario y umbral | Herramienta y comando reproducible | Entorno y salida observada | Evaluación | Evidencia |
|---|---|---|---|---|
| **EQ-01**: 1000 VU; p95 ≤2 s, errores <1 %, CPU de ambas réplicas <80 %. | `k6 run k6/carga-progresiva.js` | P8: repetición hasta 2000 VU, p95 global 7,79 ms y 0,00 % fallidas; desgloses por escalón y CPU de réplicas no fueron guardados. Generador y API compartieron máquina. | **No verificable completo.** Los indicadores HTTP agregados cumplen sus límites en esa repetición, pero falta CPU por réplica, desglose a 1000 VU y prueba desde máquina externa; resultado no concluyente. | [k6-resumen.md](evidencias/k6-resumen.md), [k6-progresiva-reintento.txt](evidencias/k6-progresiva-reintento.txt) |
| **EQ-02**: acierto ≥70 % y PostgreSQL <150 consultas/s en pico normal. | Procedimiento P7: prueba de caché con `CacheFeedMemoria` y pool pg máximo 20; ver [bd-y-cache.md](evidencias/bd-y-cache.md). | Prueba corta sintética: 100 lecturas, 80 aciertos / 20 fallos = 80,00 %; 20 consultas SQL del feed. Consultas/s en pico normal no medidas. | **Parcial; escenario completo no verificable.** El acierto de la prueba corta superó el umbral; no representa carga normal de 1000 usuarios y no se midieron consultas/s. | [bd-y-cache.md](evidencias/bd-y-cache.md) |
| **EQ-03**: reparto ≤60/40 y mensajes entre réplicas ≤2 s. | Levantar Compose con dos API y ejecutar clientes WebSocket; el procedimiento está descrito en P9. | No hay endpoint WebSocket implementado (la especificación lo deja para sprint siguiente); no había réplicas ni Caddy activos. | **No cumple.** No se puede medir reparto ni entrega entre réplicas sin canal WebSocket y dos instancias. | [08-escenarios-atributos-calidad.md](../01-analisis-de-sistema/08-escenarios-atributos-calidad.md), inspección Compose de P9 |
| **EQ-04**: `docker kill` de una réplica bajo carga; exclusión ≤30 s y recuperación ≤60 s. | `node scripts/p9-failover.mjs` con 20 solicitudes concurrentes a Caddy; durante la ejecución: `docker kill boilerplate-clean-architecture-api-a-1`. Después: `& .\scripts\p9-eq04-recovery.ps1`. | Con reintentos Caddy (`lb_retries 2`, health check 1 s): 3318 solicitudes, 41 fallidas (1,236 %), p95 195 ms. `docker kill` dejó api-a `exited` pese a `restart=unless-stopped`; al ejecutar `docker compose up -d api-a`, readiness volvió en 6,003 s. Los logs muestran fallos DNS al resolver el upstream detenido. | **No cumple completo.** Caddy redujo pero no eliminó fallos; la orden manual no provoca restart automático y requirió `compose up`. | [p9-eq04-final.txt](evidencias/p9-eq04-final.txt), [p9-eq04-recuperacion.txt](evidencias/p9-eq04-recuperacion.txt), [p9-eq04-caddy-retry.txt](evidencias/p9-eq04-caddy-retry.txt) |
| **EQ-05**: caída de worker o push; p95 de respuesta ≤1 s, cero eventos perdidos, hasta 5 reintentos. | `& .\scripts\p9-worker-recovery.ps1`; pruebas PostgreSQL y notificaciones. Se intentó push caído con `& .\scripts\p9-push-outage.ps1`. | Worker detenido: health de API 200, evento outbox `pendiente`; tras restart pasó a `procesado`, un propietario y una marca idempotente, en 2,005 s. En el intento Docker con push caído, el estado fue `procesado|0`: el adaptador push no fue invocado y no se determinó por qué; por ello no es evidencia válida de outage real. Las pruebas automatizadas sí ejercitan error simulado y los cinco intentos. No se midió p95 de POST bajo outage. | **Parcial.** Caída/recuperación real del worker y reintentos simulados están comprobados; el intento de push caído no alcanzó el adaptador y el p95 ≤1 s queda sin medir. | [p9-eq05-worker-recovery.txt](evidencias/p9-eq05-worker-recovery.txt), [p9-eq05-push-outage.txt](evidencias/p9-eq05-push-outage.txt), [p9-postgresql-worker.txt](evidencias/p9-postgresql-worker.txt) |
| **EQ-06**: restauración desde respaldo ≤60 min y pérdida ≤24 h. | `& .\scripts\p9-eq06-backup-restore.ps1`; restaura en `rimaypet_eq06_restore` y elimina la base/dump temporales. | Dump/restore real de PostgreSQL tardó 12,125 s; coincidieron usuarios 2009, reportes 613, publicaciones 2 y outbox 2625 antes/después. No hay respaldo nocturno ni Object Storage; el RPO de 24 h no se midió. | **Parcial.** El simulacro local cumple RTO ≤60 min; no acredita RPO ni programación/retención de respaldo. | [p9-eq06-backup-restore.txt](evidencias/p9-eq06-backup-restore.txt) |
| **EQ-07**: 100 % de solicitudes protegidas sin token válido respondidas 401. | `npm test -- --runInBand src/pruebas/api.pruebas.ts src/pruebas/identidad.pruebas.ts` | En ejecución conjunta de seguridad/notificaciones: 4 suites, 40/40 tests pasaron; incluye 401 para falta de token y `CA-IDE-08` para token ausente, vencido y firma ajena. | **Cumple en la batería automatizada ejecutada.** WebSocket no está implementado y queda fuera de esta evidencia. | [p9-pruebas-seguridad-push.txt](evidencias/p9-pruebas-seguridad-push.txt) |
| **EQ-08**: cero accesos indebidos a recursos ajenos. | `npm test -- --runInBand src/pruebas/alertas-casos-de-uso.pruebas.ts src/pruebas/api.pruebas.ts` | La batería conjunta de 40 tests pasó; verifica rechazo de reporte/actualización de alerta ajena y que la bandeja no reciba evento, además de ocultar mascotas ajenas en API. | **Cumple en los casos de Alertas y Perfiles probados.** No afirma cobertura de módulos aún no implementados. | [p9-pruebas-seguridad-push.txt](evidencias/p9-pruebas-seguridad-push.txt) |
| **EQ-09**: despliegue ≤10 min y regreso ≤5 min. | `& .\scripts\p9-simular-despliegue.ps1`; `npm audit --audit-level=low`; se intentaron `npm audit fix --dry-run` y `npm audit fix --force`. | Simulación build 19,419 s, cambio de etiqueta 0,114 s, rollback 0,130 s (misma imagen, sin health check). Audit sigue en 18 moderadas. npm alternó recomendaciones de Jest 30.4.2/30.5.2; no se retuvo el cambio porque no redujo avisos. | **No cumple como pipeline/despliegue.** Solo se midió manipulación de etiquetas; puerta de auditoría falla. | [p9-despliegue-simulado.txt](evidencias/p9-despliegue-simulado.txt), [p9-npm-audit.txt](evidencias/p9-npm-audit.txt), [p9-npm-audit-despues.txt](evidencias/p9-npm-audit-despues.txt) |
| **EQ-10**: reconstruir el sistema operativo desde cero ≤60 min. | `& .\scripts\p9-reconstruccion.ps1`; Compose con proyecto y volumen PostgreSQL nuevos, puertos aislados y limpieza al final. | Stack de cinco servicios llegó a `/health/ready` en 19,626 s; 7 migraciones registradas. Contenedores, red y volúmenes del proyecto de prueba se eliminaron después. Se usaron secretos de desarrollo locales ya generados, no secretos productivos. | **Cumple en reconstrucción local aislada.** Falta repetir en Oracle/host limpio con su gestor de secretos. | [p9-eq10-reconstruccion.txt](evidencias/p9-eq10-reconstruccion.txt), [script](../../tecnologia/boilerplate-clean-architecture/scripts/p9-reconstruccion.ps1) |

### Auditoría de dependencias (insumo de EQ-09)

Comando: `npm audit --audit-level=low` (directorio `tecnologia/boilerplate-clean-architecture`, Node v24.11.0/npm 11.6.1). Salida: **18 vulnerabilidades moderadas** en `glob`/`minimatch` y dependencias transitivas de Jest. `npm audit` termina con código distinto de cero, así que la puerta de seguridad **no cumple**. npm indica que la corrección automática completa requiere `--force` y cambiar Jest a una versión con cambio incompatible; no se aplicó esa actualización durante P9. Ver [p9-npm-audit.txt](evidencias/p9-npm-audit.txt).

## Carga progresiva k6 (resultados previos P8)

| Usuarios virtuales | Solicitudes/s | p95 | Errores | CPU A/B/PostgreSQL | Observación |
|---:|---|---:|---:|---|---|
| 250 | No desglosado en la salida guardada | No desglosado | No desglosado | No medido | El informe conserva solo el agregado de todos los escalones. |
| 500 | No desglosado | No desglosado | No desglosado | No medido | Ídem. |
| 1000 | No desglosado | No desglosado | No desglosado | No medido | El agregado no permite atribuir latencia/errores a este escalón. |
| 1500 | No desglosado | No desglosado | No desglosado | No medido | Ídem. |
| 2000 | No desglosado | No desglosado | No desglosado | No medido | Máximo configurado de la ejecución. |

Salida agregada de repetición: 152 408 iteraciones, 0,00 % de solicitudes fallidas y p95 HTTP 7,79 ms. Sin datos desglosados no se puede identificar en qué nivel empieza degradación ni qué recurso se agota. La primera ejecución tuvo 55,57 % fallidas y p95 4,82 ms; se sospechó vencimiento de tokens por duración de preparación, pero esa causa fue una hipótesis, no un diagnóstico medido. Las ejecuciones están en `k6-progresiva*.txt` y [k6-resumen.md](evidencias/k6-resumen.md).

## Base de datos y caché (resultados previos P7)

Para planes, buffers, tiempos reales y pool, consultar [bd-y-cache.md](evidencias/bd-y-cache.md). En la prueba sintética se midieron 80 aciertos de 100 lecturas (80 %), 20 consultas SQL por misses y pool configurado en 20; no se midieron consultas PostgreSQL por segundo durante k6 ni invalidación entre dos procesos API.

## Conclusión

- Las pruebas ejecutadas confirman seguridad de endpoints probados, atomicidad/recuperación de bandeja e idempotencia bajo las pruebas automatizadas.
- Persisten pendientes de alta disponibilidad sin errores, WebSocket, RPO/schedule de respaldos, despliegue productivo y carga desde generador externo. La reconstrucción local completa sí llegó a readiness bajo el umbral.
- `npm audit` falla por 18 avisos moderados. La prueba de cambiar Jest no limpió los avisos; no se conservó esa degradación de versión.
- Comprobación Docker más reciente: `& .\scripts\p9-comprobar-docker.ps1`, código 0. Ver [p9-docker-recheck.txt](evidencias/p9-docker-recheck.txt). Esto confirma disponibilidad actual del stack, pero no vuelve verdes los escenarios de fallo anteriores ni valida infraestructura Oracle.
