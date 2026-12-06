# Procedimientos reproducibles para EQ-01 a EQ-10

Ejecutar comandos desde `tecnologia/boilerplate-clean-architecture`, salvo que se indique otra ruta. No compartir valores de secretos ni publicar tokens de prueba. Para EQ-04/EQ-05, la prueba de fallo real requiere que Compose tenga levantados los servicios completos.

## EQ-01 — Carga y caída de réplica

1. Generar claves de desarrollo no versionadas con `npm run claves:desarrollo`. Levantar `docker compose up --build -d` y confirmar `docker compose ps` con `api-a`, `api-b`, `caddy`, `worker` y `postgres` saludables. Los servicios en Compose deben usar `DATABASE_URL` con host `postgres`, no `localhost`.
2. Desde una máquina distinta del host de la API: `k6 run k6/smoke.js` y `k6 run k6/carga-progresiva.js`; recopilar `docker stats --no-stream` por separado para contenedores API y PostgreSQL.
3. Mientras k6 mantiene carga: `docker kill boilerplate-clean-architecture-api-a-1` (confirmar el nombre real con `docker compose ps --format json`); observar `/health/ready`, errores y reparto hasta que Compose reinicie el servicio. Registrar hora de kill, exclusión y recuperación.

P9 ejecutó el smoke y la progresiva k6 con Caddy en `http://localhost:8081`; la progresiva alcanzó 2000 VU. Resultado local: p95 1,19 s (pasa <2 s), 3,69 % fallidas (falla <1 %), sin CPU por contenedor. La ejecución no es concluyente para producción porque k6 y las APIs compartieron host. Ver salidas en `p8-smoke-retry.txt` y `p8-k6-progresiva-completa.txt`.

## EQ-02 — Caché del feed

Repetir el procedimiento corto de `scripts/benchmark-p7.ts` según las instrucciones en [bd-y-cache.md](evidencias/bd-y-cache.md); guardar contadores de hit/miss, consultas de PostgreSQL y métricas del pool. Para validar el umbral de consultas/s, ejecutar el perfil de 1000 VU con la API y PostgreSQL instrumentados. La prueba P7 corta midió 80/100 aciertos, pero no pico normal ni consultas por segundo. En la progresiva k6 posterior no se capturó baseline previo de `/metrics`, por lo que no se puede separar el hit rate de esa carga; repetir leyendo contadores antes y después.

## EQ-03 — Reparto y mensajería entre réplicas

Requiere implementar el canal WebSocket. Cuando esté disponible, abrir conexiones identificadas en ambas réplicas a través de Caddy, enviar mensajes entre ellas, medir latencia con reloj monotónico y contar peticiones recibidas por `REPLICA_ID`; repetir hasta que el tamaño de muestra cubra la carga. No ejecutado: el repositorio no implementa el canal WebSocket.

## EQ-04 — Caída de API

Con los servicios saludables y k6 ya ejecutándose, obtener el nombre del servicio con `docker compose ps` y ejecutar `docker compose kill api-a`; medir segundos hasta que Caddy deje de direccionar tráfico a A y hasta que A vuelva saludable. Preservar la salida de k6 y `docker compose ps` antes/después. No matar PostgreSQL como sustituto de una réplica.

EQ-04 sí se ejecutó: con 20 solicitudes concurrentes a Caddy durante `docker kill api-a`, k6 registró 5790 solicitudes, 0 fallidas y p95 59 ms. En reposo, 5872 solicitudes, 0 fallidas y p95 53 ms. La réplica no se reinició tras el kill manual; la recuperación con `docker compose up -d api-a` tardó 6,003 s en el simulacro anterior. Ver `p9-eq04-caida-replica.txt` y `p9-eq04-recuperacion.txt`.

## EQ-05 — Worker y push

- Recuperación del worker: usar las pruebas de PostgreSQL `npm test -- --runInBand src/pruebas/postgresql.pruebas.ts`. Se ejecutaron en P9 y pasaron los casos de reintento, recuperación y dos workers.
- Push simulado: `npm test -- --runInBand src/pruebas/notificaciones.pruebas.ts`; valida error 503 temporal y limpieza de suscripción 410 sin conectarse a un proveedor externo.
- Caída operativa del worker: `& .\scripts\p9-worker-recovery.ps1`; prueba real en Compose detiene el worker, comprueba health 200, inserta un evento `UsuarioRegistrado` aislado y mide hasta procesarlo tras reiniciar.
- Push simulado real: `& .\scripts\p9-push-outage.ps1` exige destinatario elegible, llegó a `fallido|5` en 19,911 s y procesó el evento una sola vez tras recuperar el simulador (5,742 s). No se midió p95 de POST bajo fallo push; ver `p9-eq05-push-outage-final.txt`.

## EQ-06 — Restauración de respaldo

Ejecutar `& .\scripts\p9-eq06-backup-restore.ps1`: crea un dump completo temporal dentro del contenedor PostgreSQL, restaura a `rimaypet_eq06_restore`, compara conteos operativos y elimina dump/base temporales. P9 midió 12,125 s y coincidencia de los conteos muestreados. Esto acredita la mecánica de restore/RTO local, no la existencia de respaldo nocturno ni el RPO de 24 h.

Este procedimiento solo se podrá ejecutar tras configurar y tener un respaldo real. En P9 no había respaldo/Object Storage configurado, por lo que no se intentó presentar un dump ad hoc como recuperación ante desastre.

## EQ-07 — Token ausente, vencido o inválido

Ejecutar `npm test -- --runInBand src/pruebas/api.pruebas.ts src/pruebas/identidad.pruebas.ts`. La prueba `CA-IDE-08` prueba token ausente, expirado y firmado con otra clave; `api.pruebas.ts` verifica HTTP 401 en rutas protegidas. P9: incluida en ejecución conjunta de cuatro suites, 40/40 tests pasaron.

## EQ-08 — Acceso a datos ajenos

Ejecutar `npm test -- --runInBand src/pruebas/alertas-casos-de-uso.pruebas.ts src/pruebas/api.pruebas.ts`. Las pruebas incluyen rechazo al reportar/cambiar alertas ajenas y ocultación de mascotas ajenas en la API. Revisar también que el evento de bandeja queda vacío después del rechazo. P9: incluida en ejecución conjunta de cuatro suites, 40/40 tests pasaron.

## EQ-09 — Auditoría, build y rollback simulado

- Auditoría: desde el proyecto, `npm audit --audit-level=low`; guardar código de salida y reporte. Tras fijar overrides transitivos, `npm audit --audit-level=low` reportó 0 vulnerabilidades (evidencia `p9-npm-audit-overrides.txt`).
- Simulación local: `& .\scripts\p9-simular-despliegue.ps1`. El script mide build de la imagen y operaciones locales de etiquetas. P9: build 19,419 s, conmutación 0,114 s, rollback 0,130 s.
- Para validación real, desplegar una versión con digest anterior y otra candidata en un servidor de prueba, ejecutar health check antes y después del cambio y cronometrar la reversión al digest previo. Las etiquetas simuladas en P9 apuntaron al mismo digest; no demuestran el rollback de versión.

## EQ-10 — Reconstrucción de entorno

Ejecutar `& .\scripts\p9-reconstruccion.ps1`: crea un proyecto Compose y volumen nuevos, usa puertos aislados, espera `/health/ready`, verifica las siete migraciones y limpia exclusivamente el proyecto/volúmenes temporales al salir. P9 llegó a readiness en 19,626 s. El ensayo usó Docker Desktop y claves de desarrollo; repetir en Oracle/host limpio para validar infraestructura y secretos de producción.
