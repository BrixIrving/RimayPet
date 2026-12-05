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
| Estado de servicios Docker | Únicamente `boilerplate-clean-architecture-postgres-1`, imagen `postgis/postgis:19-3.7`, saludable; API A/B, worker y Caddy no estaban levantados. |

## Escenarios EQ-01 a EQ-10

| Escenario y umbral | Herramienta y comando reproducible | Entorno y salida observada | Evaluación | Evidencia |
|---|---|---|---|---|
| **EQ-01**: 1000 VU; p95 ≤2 s, errores <1 %, CPU de ambas réplicas <80 %. | `k6 run k6/carga-progresiva.js` | P8: repetición hasta 2000 VU, p95 global 7,79 ms y 0,00 % fallidas; desgloses por escalón y CPU de réplicas no fueron guardados. Generador y API compartieron máquina. | **No verificable completo.** Los indicadores HTTP agregados cumplen sus límites en esa repetición, pero falta CPU por réplica, desglose a 1000 VU y prueba desde máquina externa; resultado no concluyente. | [k6-resumen.md](evidencias/k6-resumen.md), [k6-progresiva-reintento.txt](evidencias/k6-progresiva-reintento.txt) |
| **EQ-02**: acierto ≥70 % y PostgreSQL <150 consultas/s en pico normal. | Procedimiento P7: prueba de caché con `CacheFeedMemoria` y pool pg máximo 20; ver [bd-y-cache.md](evidencias/bd-y-cache.md). | Prueba corta sintética: 100 lecturas, 80 aciertos / 20 fallos = 80,00 %; 20 consultas SQL del feed. Consultas/s en pico normal no medidas. | **Parcial; escenario completo no verificable.** El acierto de la prueba corta superó el umbral; no representa carga normal de 1000 usuarios y no se midieron consultas/s. | [bd-y-cache.md](evidencias/bd-y-cache.md) |
| **EQ-03**: reparto ≤60/40 y mensajes entre réplicas ≤2 s. | Levantar Compose con dos API y ejecutar clientes WebSocket; el procedimiento está descrito en P9. | No hay endpoint WebSocket implementado (la especificación lo deja para sprint siguiente); no había réplicas ni Caddy activos. | **No cumple.** No se puede medir reparto ni entrega entre réplicas sin canal WebSocket y dos instancias. | [08-escenarios-atributos-calidad.md](../01-analisis-de-sistema/08-escenarios-atributos-calidad.md), inspección Compose de P9 |
| **EQ-04**: `docker kill` de una réplica bajo carga; exclusión ≤30 s y recuperación ≤60 s. | `docker compose kill api-a` durante `k6 run k6/smoke.js`, luego observar `docker compose ps` y salud; no ejecutado porque `api-a` no existía en el entorno activo. | `docker compose ps --format json` mostró solo PostgreSQL saludable. Sin API A/B ni Caddy no había contenedor de réplica que matar. | **No medido.** Precondición ausente; no se simuló con un contenedor distinto porque no representaría el escenario. | [P9-PROCEDIMIENTOS.md](P9-PROCEDIMIENTOS.md) |
| **EQ-05**: caída de worker o push; p95 de respuesta ≤1 s, cero eventos perdidos, hasta 5 reintentos. | `npm test -- --runInBand src/pruebas/postgresql.pruebas.ts`; `npm test -- --runInBand src/pruebas/notificaciones.pruebas.ts` (incluidas en ejecución conjunta). | PostgreSQL: 16/16 tests pasaron, incluyendo evento pendiente entregado tras detener/reiniciar worker, reintentos con retroceso exponencial/fallo tras cinco intentos y dos workers sin duplicación. Push simulado: fallo temporal propagado y endpoint expirado eliminado. El p95 de API bajo outage no se midió. | **Parcial.** La bandeja conserva y recupera eventos en las pruebas automatizadas y las pruebas del push simulado pasan; no se midió p95 ≤1 s bajo caída real. | [p9-postgresql-worker.txt](evidencias/p9-postgresql-worker.txt), [p9-pruebas-seguridad-push.txt](evidencias/p9-pruebas-seguridad-push.txt) |
| **EQ-06**: restauración desde respaldo ≤60 min y pérdida ≤24 h. | Simulacro: crear respaldo, restaurar en base aislada, comprobar datos y cronometrar; ver P9. | No se encontró/configuró respaldo nocturno ni destino Object Storage; no se hizo restauración. | **No cumple / pendiente.** No hay respaldo desde el cual probar RPO/RTO. | [P9-PROCEDIMIENTOS.md](P9-PROCEDIMIENTOS.md) |
| **EQ-07**: 100 % de solicitudes protegidas sin token válido respondidas 401. | `npm test -- --runInBand src/pruebas/api.pruebas.ts src/pruebas/identidad.pruebas.ts` | En ejecución conjunta de seguridad/notificaciones: 4 suites, 40/40 tests pasaron; incluye 401 para falta de token y `CA-IDE-08` para token ausente, vencido y firma ajena. | **Cumple en la batería automatizada ejecutada.** WebSocket no está implementado y queda fuera de esta evidencia. | [p9-pruebas-seguridad-push.txt](evidencias/p9-pruebas-seguridad-push.txt) |
| **EQ-08**: cero accesos indebidos a recursos ajenos. | `npm test -- --runInBand src/pruebas/alertas-casos-de-uso.pruebas.ts src/pruebas/api.pruebas.ts` | La batería conjunta de 40 tests pasó; verifica rechazo de reporte/actualización de alerta ajena y que la bandeja no reciba evento, además de ocultar mascotas ajenas en API. | **Cumple en los casos de Alertas y Perfiles probados.** No afirma cobertura de módulos aún no implementados. | [p9-pruebas-seguridad-push.txt](evidencias/p9-pruebas-seguridad-push.txt) |
| **EQ-09**: despliegue ≤10 min y regreso ≤5 min. | `& .\scripts\p9-simular-despliegue.ps1` desde el proyecto boilerplate. | Build de imagen Docker `rimaypet:p9-candidato-*`: 19,419 s. Conmutación de etiqueta: 0,114 s; rollback de etiqueta: 0,130 s. La etiqueta “anterior” y la candidata apuntan al mismo artefacto; no hubo servidor, health check ni versión previa distinta. | **No verificable como despliegue real.** El build y las operaciones locales quedaron bajo umbrales, pero solo son una simulación de artefacto/etiquetas y no validan pipeline ni rollback funcional. | [p9-despliegue-simulado.txt](evidencias/p9-despliegue-simulado.txt), [script](../../tecnologia/boilerplate-clean-architecture/scripts/p9-simular-despliegue.ps1) |
| **EQ-10**: reconstruir el sistema operativo desde cero ≤60 min. | `docker compose config --quiet`, luego `docker compose up --build -d` en host limpio y prueba de salud; solo configuración/build local comprobados. | `docker build` de la imagen pasó en 19,419 s. No se reconstruyó un entorno aislado completo: faltan secretos de despliegue comprobados y no se levantaron las dos API, worker ni Caddy. | **No verificable completo.** El build de imagen aislado no demuestra reconstrucción del sistema y restauración de servicios dentro de 60 min. | [p9-despliegue-simulado.txt](evidencias/p9-despliegue-simulado.txt), [P9-PROCEDIMIENTOS.md](P9-PROCEDIMIENTOS.md) |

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
- No quedan demostrados alta disponibilidad entre réplicas, WebSocket, restauración de respaldos, despliegue productivo, reconstrucción completa ni capacidad de producción con generador externo. EQ-03 y EQ-06 tienen dependencias de implementación/operación pendientes; EQ-04/10 dependen de un entorno Compose desplegado.
- `npm audit` falla por 18 avisos moderados. Se necesita actualizar y validar las dependencias afectadas para tener la puerta CI en verde.
