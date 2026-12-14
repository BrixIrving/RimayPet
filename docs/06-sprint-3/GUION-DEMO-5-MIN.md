# Guion de la demostración (máximo 5 minutos)

La guía evalúa: proyecto en funcionamiento, despliegue, integración, evidencias en Git y que el repositorio esté compartido. **Todo en vivo**: capturas, diagramas o código solos no bastan.

## Preparación (antes de entrar)
- Dos dispositivos: la laptop (navegador) y el teléfono (o una segunda ventana en modo incógnito), con **dos cuentas de prueba** ya creadas (`preparar-demo.mjs`): «dueño» y «vecino», con ubicación cercana.
- Pestañas abiertas: la PWA en la URL pública, `/docs` (Swagger), `/estado`, el repositorio en GitHub (pestaña *Actions*) y una terminal con SSH al servidor A mostrando `docker compose logs -f worker`.
- Internet de respaldo: datos del teléfono compartidos.

## Línea de tiempo

| Tiempo | Qué muestras | Qué dices |
|---|---|---|
| 0:00 a 0:30 | La URL pública abierta, con el candado de HTTPS | «RimayPet está desplegado en Oracle Cloud, en dos servidores gratuitos: aquí está la URL pública.» |
| 0:30 a 1:00 | Una diapositiva o `docker compose ps` por SSH | «En el servidor 1: Caddy, API réplica A y worker. En el servidor 2: PostgreSQL y API réplica B. Las imágenes se publican en GitHub Container Registry.» |
| 1:00 a 3:00 | **Flujo en vivo:** con el «dueño», reportar una mascota perdida; abrir el enlace público de la alerta; en la terminal, el worker registrando el procesamiento; en el teléfono (vecino) ver el aviso o el estado | «La PWA habla con Caddy, que reparte entre dos réplicas; la API guarda el reporte y el evento en PostgreSQL en la misma transacción; el worker lo entrega después, sin hacer esperar a quien reportó.» |
| 3:00 a 3:40 | `/estado` o Swagger (`/docs`) mostrando la réplica que responde; dos recargas con `X-Replica-Id` distinto | «Esto demuestra el balanceo entre las dos réplicas.» |
| 3:40 a 4:30 | GitHub: commits por tarea, *Actions* en verde (publicar y desplegar) | «El despliegue es automático: se publica la imagen, se despliega B y luego A, se hace una prueba de humo y, si falla, se vuelve a la versión anterior.» |
| 4:30 a 5:00 | Cierre | «Repositorio compartido con la docente; la documentación y el procedimiento de despliegue están en `docs/06-sprint-3`.» |

## Si algo falla
| Problema | Qué hacer |
|---|---|
| La URL no abre | Cambiar a datos del teléfono; si sigue, mostrar `docker compose ps` por SSH y explicar la causa. Ten un video corto de respaldo, pero **no lo uses como sustituto** salvo emergencia |
| El certificado se ve inválido | Abrir la dirección en otra ventana; revisar que el dominio apunte a la IP |
| El worker no registra nada | Mostrar `docker compose logs worker` en el servidor A y verificar `PUSH_SIMULADO` |
| No hay segundo dispositivo | Usar una ventana de incógnito con otra cuenta |

## Frases a evitar
- «Funciona en mi computadora.» La guía exige que esté desplegado.
- Afirmar que las notificaciones push son reales si `PUSH_SIMULADO=true`: di que el canal de envío está **simulado** y se observa en los registros del worker.
