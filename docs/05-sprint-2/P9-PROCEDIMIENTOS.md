# Procedimientos reproducibles para EQ-01 a EQ-10

Ejecutar comandos desde `tecnologia/boilerplate-clean-architecture`, salvo que se indique otra ruta. No compartir valores de secretos ni publicar tokens de prueba. Para EQ-04/EQ-05, la prueba de fallo real requiere que Compose tenga levantados los servicios completos.

## EQ-01 — Carga y caída de réplica

1. Levantar `docker compose up --build -d` y confirmar `docker compose ps` con `api-a`, `api-b`, `caddy`, `worker` y `postgres` saludables.
2. Desde una máquina distinta del host de la API: `k6 run k6/smoke.js` y `k6 run k6/carga-progresiva.js`; recopilar `docker stats --no-stream` por separado para contenedores API y PostgreSQL.
3. Mientras k6 mantiene carga: `docker kill boilerplate-clean-architecture-api-a-1` (confirmar el nombre real con `docker compose ps --format json`); observar `/health/ready`, errores y reparto hasta que Compose reinicie el servicio. Registrar hora de kill, exclusión y recuperación.

En P9 no se ejecutó `docker kill`: la precondición no se cumplía. El estado de Compose consultado solo contenía PostgreSQL.

## EQ-02 — Caché del feed

Repetir el procedimiento corto de `scripts/benchmark-p7.ts` según las instrucciones en [bd-y-cache.md](evidencias/bd-y-cache.md); guardar contadores de hit/miss, consultas de PostgreSQL y métricas del pool. Para validar el umbral de consultas/s, ejecutar el perfil de 1000 VU con la API y PostgreSQL instrumentados. La prueba P7 corta midió 80/100 aciertos, pero no pico normal ni consultas por segundo.

## EQ-03 — Reparto y mensajería entre réplicas

Requiere implementar el canal WebSocket. Cuando esté disponible, abrir conexiones identificadas en ambas réplicas a través de Caddy, enviar mensajes entre ellas, medir latencia con reloj monotónico y contar peticiones recibidas por `REPLICA_ID`; repetir hasta que el tamaño de muestra cubra la carga. No ejecutado: el repositorio no implementa el canal WebSocket.

## EQ-04 — Caída de API

Con los servicios saludables y k6 ya ejecutándose, obtener el nombre del servicio con `docker compose ps` y ejecutar `docker compose kill api-a`; medir segundos hasta que Caddy deje de direccionar tráfico a A y hasta que A vuelva saludable. Preservar la salida de k6 y `docker compose ps` antes/después. No matar PostgreSQL como sustituto de una réplica.

No ejecutado porque `api-a`, `api-b` y Caddy no estaban iniciados en el entorno activo.

## EQ-05 — Worker y push

- Recuperación del worker: usar las pruebas de PostgreSQL `npm test -- --runInBand src/pruebas/postgresql.pruebas.ts`. Se ejecutaron en P9 y pasaron los casos de reintento, recuperación y dos workers.
- Push simulado: `npm test -- --runInBand src/pruebas/notificaciones.pruebas.ts`; valida error 503 temporal y limpieza de suscripción 410 sin conectarse a un proveedor externo.
- Caída operativa: con Compose saludable, crear una alerta bajo `SIMULAR_PUSH_CAIDO=true` (según configuración del proyecto), comprobar que la API contesta, inspeccionar el evento pendiente, reiniciar `worker` y confirmar entrega única. Medir p95 de POST y anotar intentos hasta fallo final. La revisión P9 ejecutó la batería automatizada, no una caída de contenedor bajo carga.

## EQ-06 — Restauración de respaldo

Antes de probar, habilitar el job de respaldo y elegir una base aislada con espacio suficiente. Crear un dump con `docker compose exec -T postgres pg_dump -U postgres -Fc rimaypet > rimaypet-eq06.dump`; cronometrar `docker compose exec -T postgres createdb -U postgres rimaypet_restore` y `docker compose exec -T postgres pg_restore -U postgres -d rimaypet_restore < rimaypet-eq06.dump`; verificar migraciones y conteos funcionales. Registrar antigüedad del último dump como RPO y el tiempo hasta health-ready como RTO. Borrar luego el dump de prueba y la base aislada conforme a la política local.

Este procedimiento solo se podrá ejecutar tras configurar y tener un respaldo real. En P9 no había respaldo/Object Storage configurado, por lo que no se intentó presentar un dump ad hoc como recuperación ante desastre.

## EQ-07 — Token ausente, vencido o inválido

Ejecutar `npm test -- --runInBand src/pruebas/api.pruebas.ts src/pruebas/identidad.pruebas.ts`. La prueba `CA-IDE-08` prueba token ausente, expirado y firmado con otra clave; `api.pruebas.ts` verifica HTTP 401 en rutas protegidas. P9: incluida en ejecución conjunta de cuatro suites, 40/40 tests pasaron.

## EQ-08 — Acceso a datos ajenos

Ejecutar `npm test -- --runInBand src/pruebas/alertas-casos-de-uso.pruebas.ts src/pruebas/api.pruebas.ts`. Las pruebas incluyen rechazo al reportar/cambiar alertas ajenas y ocultación de mascotas ajenas en la API. Revisar también que el evento de bandeja queda vacío después del rechazo. P9: incluida en ejecución conjunta de cuatro suites, 40/40 tests pasaron.

## EQ-09 — Auditoría, build y rollback simulado

- Auditoría: desde el proyecto, `npm audit --audit-level=low`; guardar código de salida y reporte. P9 resultó con 18 vulnerabilidades moderadas y código no-cero.
- Simulación local: `& .\scripts\p9-simular-despliegue.ps1`. El script mide build de la imagen y operaciones locales de etiquetas. P9: build 19,419 s, conmutación 0,114 s, rollback 0,130 s.
- Para validación real, desplegar una versión con digest anterior y otra candidata en un servidor de prueba, ejecutar health check antes y después del cambio y cronometrar la reversión al digest previo. Las etiquetas simuladas en P9 apuntaron al mismo digest; no demuestran el rollback de versión.

## EQ-10 — Reconstrucción de entorno

En host limpio con Docker Compose instalado y secretos preparados fuera del repositorio: `docker compose config --quiet`; `docker compose up --build -d`; `docker compose ps`; esperar readiness, correr migraciones y `npm test -- --runInBand src/pruebas/api.pruebas.ts src/pruebas/postgresql.pruebas.ts`. Cronometrar desde configuración limpia hasta todas las comprobaciones de salud. No ejecutar sobre un volumen de producción. P9 solo construyó la imagen Docker; no hubo host limpio ni entorno completo listo, por lo que EQ-10 queda sin medir.
