# P8: resumen de pruebas k6

## Salidas reales

| Ejecución | Evidencia | Resultado medido |
|---|---|---|
| Humo (`k6 run k6/smoke.js`) | [k6-smoke.txt](k6-smoke.txt) | 21 505 iteraciones; 43 010 checks correctos; 0 % de solicitudes fallidas; p95 HTTP 3,41 ms. |
| Progresiva, primer intento | [k6-progresiva.txt](k6-progresiva.txt) | 250, 500, 1000, 1500 y 2000 VU; 55,57 % de solicitudes fallidas; p95 4,82 ms. El umbral de fallos no pasó. |
| Preparación y sesiones del primer intento | [k6-siembra.txt](k6-siembra.txt), [k6-sesiones.txt](k6-sesiones.txt) | 2000 usuarios, mascotas y sesiones distintas; 10 alertas de consulta. |
| Progresiva, repetición | [k6-progresiva-reintento.txt](k6-progresiva-reintento.txt) | 152 408 iteraciones; máximo 2000 VU; 0,00 % de solicitudes fallidas; p95 7,79 ms; ambos umbrales pasaron. |
| Sesiones antes del pico | [k6-sesiones-alerta.txt](k6-sesiones-alerta.txt) | 2000 sesiones reautenticadas. |
| Pico de alertas (`k6 run k6/alerta-pico.js`) | [k6-alerta-pico.txt](k6-alerta-pico.txt) | 600 reportes a 5/s; 600 respuestas 201; 0 % de fallos; p95 25,53 ms (umbral < 1000 ms). |

La primera carga falló después de preparar las cuentas. La hipótesis, coherente con la duración de la siembra y la duración JWT de 15 minutos, es que parte de los accesos ya había vencido cuando comenzó la prueba. Para la repetición se inició sesión justo antes de k6 y cada VU renovó su token desde su primera iteración, luego cada 10 minutos. La repetición pasó todos los checks.

El pico de alertas se ejecutó con el worker activo: la base mostraba 613 eventos de alertas procesados después del test. Este resultado mide la respuesta al crear reportes mientras el procesamiento asíncrono opera normalmente; no demuestra el comportamiento con el worker detenido.

## Límite de esta medición

k6 se ejecutó en la misma máquina que la API local. Por eso la medición **no es concluyente** para capacidad de producción: el generador y la aplicación comparten CPU, memoria y red.

## Cómo repetir desde otra máquina o en Oracle

1. Instala k6 en una máquina separada del servidor que ejecuta la API. Para Oracle, usa una VM de carga distinta de las dos instancias de aplicación.
2. Usa el endpoint público de Caddy (por ejemplo, `https://<dominio>`), o la IP/puerto expuestos para pruebas. Abre el acceso solo desde la IP del generador.
3. En esa máquina, clona el repositorio y ejecuta la preparación contra el endpoint objetivo, con la configuración de prueba correspondiente: `BASE_URL=https://<dominio> npm run seed:k6`. En PowerShell: `$env:BASE_URL='https://<dominio>'; npm run seed:k6`.
4. Ejecuta `k6 run k6/smoke.js` y después `k6 run k6/carga-progresiva.js`. Para el pico: `k6 run k6/alerta-pico.js`.
5. Copia `k6/tokens.json`, `k6/mascotas.json` y `k6/alertas.json` de manera privada a la máquina generadora; no los publiques ni los agregues a Git. Al terminar, elimina esos archivos y las cuentas de carga del entorno remoto.

Las salidas de la ejecución de esta máquina son los archivos `k6-*.txt` en esta carpeta. Para repetir contra Oracle, guarda nuevos archivos separados con fecha/servidor y conserva los parámetros usados; no mezcles ambas mediciones.
