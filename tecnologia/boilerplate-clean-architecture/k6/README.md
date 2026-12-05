# Pruebas de carga con k6

| Guion | Escenario | Qué mide |
|---|---|---|
| `smoke.js` | Humo | La API y el balanceador responden |
| `carga-progresiva.js` | EQ-01, EQ-02, EQ-03 | Hasta 2000 usuarios virtuales: tiempos, errores, reparto entre réplicas y aciertos de caché |
| `alerta-pico.js` | EQ-05 | Respuesta en 1 s o menos al reportar alertas, con el worker o el push caídos |

## Preparación
1. Instalar k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/) y levantar el entorno con `docker compose up -d`.
2. Con la API y el worker PostgreSQL levantados, ejecutar `npm run seed:k6`. Genera 2000 cuentas distintas por corrida, mascotas, una publicación común, seguimientos y alertas; guarda `tokens.json`, `alertas.json` y `mascotas.json` en esta carpeta. Los ficheros se ignoran en Git. `K6_TEST_USERS` permite sembrar hasta 2000 usuarios y `K6_SEED_CONCURRENCY` cambia el paralelismo de preparación.
3. Los tokens JWT de acceso conservan su duración normal de 15 minutos. `carga-progresiva.js` rota el token de renovación de cada VU antes de que venza el acceso, sin cambiar la política de identidad.

## Ejecución
```bash
k6 run k6/smoke.js
k6 run -e BASE_URL=http://<ip-de-la-aplicacion>:8080 k6/carga-progresiva.js | tee docs/05-sprint-2/evidencias/k6-progresiva.txt
k6 run -e BASE_URL=http://<ip-de-la-aplicacion>:8080 k6/alerta-pico.js
```
En otra terminal, registrar el uso de recursos: `docker stats --no-stream >> evidencias/docker-stats.txt` cada 10 segundos.

## Advertencias
- Ejecutar k6 desde otra máquina. Si comparte equipo con la aplicación, el resultado no es concluyente.
- Para una medición representativa, copiar el repositorio y los JSON de preparación a una máquina de carga separada, ejecutar k6 allí y apuntar `BASE_URL` a la IP/DNS público del Caddy o al servidor Oracle que recibe el tráfico. No exponer los JSON de prueba en el repositorio ni en un endpoint público.
- La carga progresiva tiene 26 minutos de etapas y usa tokens de renovación rotados; antes de repetirla ejecuta `npm run seed:k6` para crear sesiones recientes. El escenario de pico dura 2 minutos.
- Resultados reales de esta ejecución y cómo repetir desde otra máquina: `docs/05-sprint-2/evidencias/k6-resumen.md`.
- No ajustar umbrales ni resultados: se reporta lo que salga.
