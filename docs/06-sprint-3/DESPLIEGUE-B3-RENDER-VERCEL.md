# Despliegue B3: Vercel + Render + Neon + Cloudflare R2

Topología gratuita para una demo: PWA estática en Vercel, API en Render, PostgreSQL/PostGIS en Neon, archivos en Cloudflare R2 y worker ejecutado como tarea programada de GitHub Actions. La API y el worker usan el mismo código y la misma bandeja de salida PostgreSQL. No hay proceso worker permanente. Los planes gratuitos y sus límites pueden cambiar; confirma los límites mostrados por cada cuenta antes del despliegue.

## 1. Base PostgreSQL en Neon

1. Usa el proyecto Neon ya creado y comprueba que `postgis` está disponible y que las migraciones se aplican al arrancar la API.
2. Copia la URL de conexión directa de Neon (no la del pooler) y conserva TLS (`sslmode=require`). La API mantiene un listener `LISTEN/NOTIFY` mientras está activa para invalidar las cachés locales.
3. Crea un secreto `NEON_DATABASE_URL` en GitHub Actions con esta URL. En Render se configura la misma conexión como `DATABASE_URL`. Nunca la guardes en el repositorio.

## 2. Desplegar la API en Render

1. En Render, crea un Blueprint desde `BrixIrving/RimayPet` y selecciona el archivo raíz `render.yaml`. El Blueprint configura el servicio Docker `rimaypet-api`, usa `/health/ready` como health check y espera a que pasen los chequeos del commit antes del auto deploy.
2. Render asignará una URL HTTPS `*.onrender.com`. El dominio previsto en `frontend/vercel.json` es `https://rimaypet-api.onrender.com`. Si Render asigna otro nombre, cambia los dos destinos de rewrite por la URL real antes de publicar la PWA.
3. Completa las variables `DATABASE_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `R2_PUBLIC_BASE_URL` en el servicio. Las claves marcadas `sync: false` se ingresan de forma privada en Render. Render proporciona `PORT` automáticamente.
4. En la demo, la API usa `PUSH_SIMULADO=true` y `PUSH_SIMULADO_FALLA=false`; así puede arrancar sin credenciales VAPID y registra la entrega simulada. Para Web Push real, desactiva el simulador y configura las claves VAPID y un `VAPID_SUBJECT` con contacto real.
5. El archivo `render.yaml` elige `MEDIA_ADAPTER=r2`. Requiere un token S3 limitado al bucket `rimaypet-media` y el Public Development URL `r2.dev` configurado en Cloudflare. Si R2 todavía no está preparado, cambia temporalmente `MEDIA_ADAPTER` a `local` en Render; el almacenamiento local de un servicio gratuito puede ser efímero y no debe usarse para conservar imágenes.
6. Para JWT, genera una pareja de producción en una sesión PowerShell limpia desde la raíz del repositorio:

   ```powershell
   . .\tecnologia\boilerplate-clean-architecture\scripts\generar-claves-produccion.ps1
   ```

   Copia cada PEM directamente al campo secreto correspondiente de Render. No los guardes en archivos ni ejecutes el generador de nuevo después del despliegue: reemplazar la pareja invalida los tokens activos. Al terminar, borra las variables de entorno de la sesión y el portapapeles.
7. Verifica `https://rimaypet-api.onrender.com/health/ready` y Swagger en `/docs`. En el plan gratuito la instancia puede suspenderse tras inactividad, así que la primera solicitud posterior puede tardar en despertar.

## 3. Worker programado en GitHub Actions

El workflow `.github/workflows/worker-programado.yml` se ejecuta cada cinco minutos y también permite `workflow_dispatch`. En cada ejecución instala dependencias y ejecuta una sola pasada del despachador con `FOR UPDATE SKIP LOCKED`; el pool se cierra al finalizar. La bandeja conserva los eventos si Actions está retrasado o el job falla, y la siguiente ejecución puede retomarlos. El lock de PostgreSQL mantiene la exclusión frente a otras ejecuciones.

Requisitos:

- Guardar `NEON_DATABASE_URL` como secret de Actions (Settings → Secrets and variables → Actions).
- Mantener el repositorio público para que los minutos estándar de Actions no consuman la cuota mensual de repositorios privados; revisar la política vigente.
- La programación de Actions no es puntual: GitHub puede retrasar ejecuciones en periodos de alta carga. La demora normal prevista es de hasta cinco minutos, pero no es una garantía de entrega en tiempo real.
- El job usa `PUSH_SIMULADO=true`, por lo que procesa y registra notificaciones simuladas. Web Push real exige VAPID y una configuración adicional.
- El worker no necesita claves JWT ni credenciales R2.

## 4. Publicar la PWA en Vercel

1. Importa el repositorio en Vercel con `frontend` como Root Directory, `npm ci`, `npm run build` y `dist` como directorio de salida.
2. Comprueba que `frontend/vercel.json` apunta al dominio asignado por Render en ambos rewrites (`/api/v1/*` y `/health/*`). El navegador usa rutas relativas y conserva un origen.
3. Despliega y revisa registro, inicio de sesión, alta de mascota, reporte de alerta, estado público y carga/lectura de un medio R2.

## 5. CI y despliegue continuo

El workflow `ci.yml` compila y prueba el backend y la PWA y se puede iniciar manualmente desde Actions. `render.yaml` establece `autoDeployTrigger: checksPass` para que Render espere los chequeos de GitHub antes de desplegar.

Vercel conserva la integración Git para crear deployments, pero `frontend/vercel.json` declara `ignoreCommand: node scripts/esperar-ci.mjs`. Ese comando consulta los checks `pruebas`, `pwa` e `imagen` del commit actual y espera hasta 10 minutos: si todos pasan, permite la compilación; si alguno falla, Vercel omite el deployment; si GitHub no responde o CI no termina, falla de forma cerrada. El repositorio debe ser público para consultar los checks sin añadir un token. Así se mantiene el despliegue automático con la condición de CI sin crear otra credencial.

Guarda la evidencia real (URL, commit, fecha, estado de `/health/ready`, ejecución manual del worker y flujo de una alerta) en `docs/06-sprint-3/PLANTILLA-EVIDENCIAS-S3.md`. No marques el primer despliegue completado antes de ejecutar esas comprobaciones.

## Límites de esta topología

- Render Free puede suspender la API inactiva; habrá latencia de arranque en frío y no hay garantía de disponibilidad continua.
- El worker programado introduce latencia y depende de que GitHub Actions ejecute el cron; no sustituye un worker continuo para alertas urgentes.
- GitHub puede retrasar o descartar cron durante carga alta; la bandeja permite reintentar en ejecuciones posteriores.
- El almacenamiento local de Render no es persistencia para medios. Usa R2 para conservarlos.
- La topología no despliega dos réplicas, Caddy, balanceo, failover ni respaldo programado; no verifica los criterios del diseño Oracle.
- La oferta gratuita no implica que cualquier uso académico/comercial esté permitido. Confirma elegibilidad, cuotas y políticas actuales de Render, Neon, R2, Vercel y GitHub.
