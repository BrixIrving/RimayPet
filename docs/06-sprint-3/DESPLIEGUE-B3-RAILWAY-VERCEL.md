# Despliegue B3: Vercel + Railway + Neon + Cloudflare R2

Topología gratuita para la demo, separada por responsabilidad: PWA estática en Vercel, API y worker en Railway, PostgreSQL/PostGIS en Neon, medios en Cloudflare R2, repositorio y CI/CD en GitHub. API y worker ejecutan el mismo monolito modular con comandos diferentes. No se compra dominio: Vercel entrega `*.vercel.app`, Railway `*.up.railway.app` y R2 puede publicar un endpoint `r2.dev` para pruebas.

Límites revisados el 17-12-2026: Railway Free incluye $5 de uso mensual y tres servicios; al agotar el crédito se detienen. Neon Free incluye 100 CU-horas, 1 GB de almacenamiento y escala a cero cuando queda inactivo. La documentación de Neon lista PostGIS. Cloudflare R2 Standard incluye 10 GB-mes, 1 millón de operaciones A y 10 millones B, con egreso gratuito. Vercel Hobby es gratuito para uso personal/no comercial. Consulta [Railway Free](https://docs.railway.com/pricing/free-plan), [Neon](https://neon.com/pricing), [extensiones PostgreSQL de Neon](https://neon.com/docs/extensions/pg-extensions), [R2](https://developers.cloudflare.com/r2/pricing/) y [Vercel Hobby](https://vercel.com/docs/plans/hobby).

El worker de este proyecto consulta la bandeja cada segundo. Si permanece activo, consume cómputo de Railway y mantiene activo Neon; las cuotas gratuitas no garantizan disponibilidad continua todo el mes. Esto sirve para una demo corta. Para mantenerlo gratis por más tiempo, después se puede ejecutar el worker como tarea periódica de GitHub Actions, aceptando hasta cinco minutos de demora y probando ese modo antes de sustituir el proceso continuo.

## 1. Crear PostgreSQL/PostGIS en Neon

1. Crea una cuenta y un proyecto Neon Free con la versión de PostgreSQL compatible con el repositorio.
2. Comprueba que `postgis` aparece entre las extensiones disponibles. Las migraciones del backend ejecutan `CREATE EXTENSION IF NOT EXISTS postgis`; tras iniciar la API, confirma que completan sin error.
3. Copia la cadena de conexión directa (no la cadena de pooler) para Railway y añade `sslmode=require` si Neon no lo incluye. La conexión directa preserva la conexión persistente que requiere `LISTEN/NOTIFY` para invalidar la caché. No publiques esta cadena.
4. Conserva el límite Free de 1 GB y exporta un respaldo antes de borrar el proyecto. El nivel gratuito no equivale a alta disponibilidad.

## 2. Crear API y worker en Railway

1. Crea un proyecto Railway y conecta el repositorio `BrixIrving/RimayPet`.
2. Crea el servicio API desde el repo. Configura Root Directory `tecnologia/boilerplate-clean-architecture`; Railway usará su `Dockerfile`. En Settings > Networking asigna un dominio gratuito. Si está disponible, usa `rimaypet-api.up.railway.app`, que coincide con los rewrites de `frontend/vercel.json`. Si Railway asigna otro dominio, cambia el destino de ambos rewrites y vuelve a desplegar Vercel.
3. Configura las variables de API:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | Cadena directa del proyecto Neon con TLS obligatorio |
   | `REPLICA_ID` | `railway` |
   | `PUSH_SIMULADO` | `true` para la demo sin claves VAPID |
   | `PUSH_SIMULADO_FALLA` | `false` |
   | `MEDIA_ADAPTER` | `r2` |
   | `R2_ENDPOINT` | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
   | `R2_BUCKET` | Nombre del bucket |
   | `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Credenciales S3 de R2 con acceso solo al bucket |
   | `R2_REGION` | `auto` |
   | `R2_PUBLIC_BASE_URL` | URL pública `r2.dev` del bucket para esta demo |
   | `MEDIA_PUBLIC_BASE_URL` | No se usa cuando `MEDIA_ADAPTER=r2` |
   | `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY` | Claves RSA PEM en variables secretas Railway; genéralas localmente con el procedimiento de la sección siguiente y pégalas en Railway sin guardarlas en archivos |

   No fijes `PORT`: Railway lo inyecta. En los servicios de Railway, limita réplicas a una durante la demo y vigila el uso mensual.

### Generar las claves JWT de producción (PowerShell)

En una sesión PowerShell limpia, desde la raíz del repositorio:

```powershell
. .\tecnologia\boilerplate-clean-architecture\scripts\generar-claves-produccion.ps1
```

El comando genera RSA de 3072 bits y asigna los PEM a `JWT_PRIVATE_KEY` y `JWT_PUBLIC_KEY` solo en esa sesión. No imprime ni escribe claves a disco. Copia cada valor al portapapeles para pegarlo directamente en la variable secreta Railway:

```powershell
Set-Clipboard -Value $env:JWT_PRIVATE_KEY
# Pega en Railway; luego copia la pública:
Set-Clipboard -Value $env:JWT_PUBLIC_KEY
# Pega en Railway y limpia el portapapeles:
Set-Clipboard -Value ''
```

Tras guardar ambas variables en Railway, elimina las variables de la sesión con `Remove-Item Env:JWT_PRIVATE_KEY, Env:JWT_PUBLIC_KEY`. No ejecutes de nuevo el generador después del despliegue: cambiar la pareja invalida los tokens emitidos. El generador de desarrollo (`npm run claves:desarrollo`) no se usa para producción.

4. Crea el segundo servicio desde el mismo repo y Root Directory. Override Start Command: `node src/trabajador.ts`. Define `DATABASE_URL` con la cadena Neon, `PUSH_SIMULADO=true`, `PUSH_SIMULADO_FALLA=false`, `WORKER_INTERVAL_MS=1000`. No publiques un dominio para el worker.
5. Confirma que la API responde `200` en `/health/ready` y que una migración habilitó PostGIS. No copies secretos en el repositorio, comandos del workflow ni capturas.

### Configurar bucket R2

1. Crea un bucket Standard y una API token S3 con permisos mínimos de lectura/escritura para ese bucket.
2. Habilita el Public Development URL solo para la demo, copia el `r2.dev` base y ponlo en `R2_PUBLIC_BASE_URL`. El URL `r2.dev` es público y está limitado para desarrollo; no lo uses para producción. [Documentación de acceso público R2](https://developers.cloudflare.com/r2/buckets/public-buckets/).
3. Configura `R2_ENDPOINT`, `R2_BUCKET`, credenciales y región en Railway; redespliega y valida una carga/lectura de imagen desde la PWA.
4. En CORS del bucket autoriza únicamente el origen de producción Vercel, métodos `GET`, `HEAD` y `PUT` y encabezados requeridos por la URL firmada (`Content-Type`). No uses `*` como origen.

## 3. Publicar la PWA en Vercel

1. Importa el repositorio en Vercel y elige `frontend` como Root Directory. Configura Framework Vite, Install Command `npm ci`, Build Command `npm run build` y Output Directory `dist`.
2. `frontend/vercel.json` reescribe `/api/v1/*` y `/health/*` al dominio Railway sin cambiar la URL del navegador. Comprueba que ese dominio coincide exactamente con el que asignó Railway.
3. El dominio Vercel ya usa HTTPS. El frontend sigue llamando rutas relativas y no necesita `VITE_API_ORIGIN` ni CORS.

## 4. Despliegue continuo y CI

GitHub Actions conserva las pruebas, build de la PWA, lint OpenAPI, auditoría y cobertura de `ci.yml`. El flujo CI actual todavía no publica en estas plataformas. Para un despliegue continuo que espere pruebas verdes, debe añadirse un workflow de GitHub Actions que se ejecute tras el éxito de CI y use los tokens Railway/Vercel como secretos del repositorio; desactiva los auto-deploys independientes de los proveedores para que no adelanten un despliegue antes de CI. No elimines el flujo Oracle existente; registra este B3 como otro destino.

El primer deploy necesita autorizar las integraciones GitHub en Railway y Vercel, generar los secretos en cada proveedor y confirmar los límites disponibles. No guardar tokens de proveedores en el repo.

## 5. Verificación funcional

Abre la URL Vercel desde un dispositivo externo y verifica registro, login, alta de mascota, reporte de alerta, estado público, carga y lectura de una imagen R2 y que el worker procese el evento. Comprueba `/health/ready` a través de Vercel, HTTPS y la cabecera `X-Replica-Id`. El push queda simulado mientras `PUSH_SIMULADO=true`; Web Push real requiere VAPID y una suscripción del navegador.

Guarda resultados reales (URLs, commit, fecha, salida de pruebas, cuotas observadas y log del worker) en `docs/06-sprint-3/PLANTILLA-EVIDENCIAS-S3.md`. No marques T-INT-08 como completada hasta ejecutar y guardar el flujo real.

## Límites y costos

- No se compra dominio; los subdominios Vercel/Railway y `r2.dev` bastan para la demo. `r2.dev` es público y está limitado a desarrollo.
- Railway: el worker continuo puede agotar los $5 de crédito y parar API/worker. Al superar cuotas gratuitas de otro proveedor puede dejar de atender o generar cobro según la política vigente; revisa alertas y límites de cuenta antes de publicar.
- Neon: 100 CU-horas y 1 GB; verifica PostGIS y el tiempo activo real. Si el worker mantiene consultas continuas, el cómputo puede no escalar a cero.
- R2: no publicar fotos privadas mediante un bucket público; cambiar a URLs firmadas o dominio propio si el caso de uso lo exige. Sobre 10 GB u operaciones incluidas, puede haber cargos.
- Vercel Hobby está dirigido a uso personal/no comercial y aplica límites del plan. Confirma elegibilidad para el uso académico del proyecto.
- La topología no despliega dos réplicas, Caddy, balanceo, failover ni respaldo programado. Su despliegue no verifica los criterios de disponibilidad del diseño Oracle.
