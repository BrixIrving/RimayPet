# Guion de la demostración (máximo 5 minutos)

La demo pública usa B3: PWA en Vercel, API en Render, datos en Neon, medios en Cloudflare R2 y worker periódico de GitHub Actions. No se debe presentar la ruta Oracle, dos réplicas, Caddy ni rollback como infraestructura activa. El worker procesa eventos cada cinco minutos y el push está simulado.

## Preparación

- Crea o verifica las cuentas con `preparar-demo.mjs`; la clave se lee desde `DEMO_CLAVE` y no se guarda en Git.
- Abre la PWA pública y la documentación Swagger directa de la API.
- Abre GitHub Actions con los workflows CI y `worker-programado`.
- Comprueba con tiempo que hay una ejecución reciente del worker. La programación no es en tiempo real; deja margen para su intervalo.
- Ten conexión de Internet de respaldo. No muestres secretos, valores de variables ni datos personales.

## Línea de tiempo

| Tiempo | Qué muestras | Qué dices |
|---|---|---|
| 0:00 a 0:30 | La PWA en `https://rimay-pet.vercel.app` con HTTPS | «La PWA está en Vercel y la API en Render; esta es la demo pública.» |
| 0:30 a 1:00 | El diagrama B3 y Swagger en `https://rimaypet-api.onrender.com/docs` | «La PWA envía las rutas de API a un monolito modular; usa Neon para datos y R2 para medios.» |
| 1:00 a 3:00 | Con la cuenta dueño, crea o abre una alerta; consulta su estado público y muestra la cuenta vecina | «La alerta y el evento se persisten en PostgreSQL. El worker los procesa en una ejecución programada; el aviso push de esta demo es simulado.» |
| 3:00 a 3:40 | GitHub Actions, una ejecución exitosa de CI y una ejecución de `worker-programado` | «CI prueba el backend, la PWA y la imagen. El worker se ejecuta por intervalos y puede tener demora.» |
| 3:40 a 4:30 | GitHub Actions y la documentación de despliegue | «Render y Vercel esperan que los checks pasen. El workflow Oracle es una ruta condicional, no el despliegue activo de esta demo.» |
| 4:30 a 5:00 | Cierre y README | «La topología, los pasos y los datos pendientes están documentados en `docs/06-sprint-3`.» |

## Si algo falla

| Problema | Qué hacer |
|---|---|
| La PWA no abre | Cambia a la conexión de respaldo y revisa el estado de Vercel |
| La API tarda en responder | Abre la ruta `/health/ready` y verifica el estado del servicio Render |
| El worker no ha procesado eventos | Explica el intervalo de cinco minutos; no afirmes entrega inmediata |
| No está disponible el flujo de cuenta | Usa las cuentas de prueba preparadas y muestra el estado público sin revelar claves |

No ejecutar `verificar-despliegue.sh` durante la presentación salvo autorización: crea cuenta, ubicación, mascota y alerta en el entorno destino.
