# Pruebas de carga con k6

| Guion | Escenario | Qué mide |
|---|---|---|
| `smoke.js` | Humo | La API y el balanceador responden |
| `carga-progresiva.js` | EQ-01, EQ-02, EQ-03 | Hasta 2000 usuarios virtuales: tiempos, errores, reparto entre réplicas y aciertos de caché |
| `alerta-pico.js` | EQ-05 | Respuesta en 1 s o menos al reportar alertas, con el worker o el push caídos |

## Preparación
1. Instalar k6 (https://grafana.com/docs/k6/latest/set-up/install-k6/) y levantar el entorno con `docker compose up -d`.
2. Ejecutar el script de siembra (pedirlo en el prompt P8) para generar `tokens.json`, `alertas.json` y `mascotas.json` en esta carpeta. No se versionan.
3. Para las pruebas de carga, usar tokens de acceso de larga duración **solo en pruebas** (`JWT_TTL_SEGUNDOS`), porque la prueba dura unos 26 minutos.

## Ejecución
```bash
k6 run smoke.js
k6 run -e BASE_URL=http://<ip-de-la-aplicacion>:8080 carga-progresiva.js | tee ../docs/05-sprint-2/evidencias/k6-progresiva.txt
k6 run -e BASE_URL=http://<ip-de-la-aplicacion>:8080 alerta-pico.js
```
En otra terminal, registrar el uso de recursos: `docker stats --no-stream >> evidencias/docker-stats.txt` cada 10 segundos.

## Advertencias
- Ejecutar k6 desde otra máquina. Si comparte equipo con la aplicación, el resultado no es concluyente.
- No ajustar umbrales ni resultados: se reporta lo que salga.
