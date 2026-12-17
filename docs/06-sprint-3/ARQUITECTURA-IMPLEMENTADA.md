# Arquitectura implementada

## Estado y alcance

La topología que sirve la demo pública es B3: Vercel, Render, Neon, Cloudflare R2 y GitHub Actions. El dominio y las rutas de salud se comprobaron mediante solicitudes HTTP `GET` el 17 de diciembre de 2026; los resultados están en [evidencias/verificacion-lectura.txt](evidencias/verificacion-lectura.txt).

La arquitectura Oracle de dos servidores que aparece en documentos de diseño no está confirmada como producción activa. El workflow de Oracle es opcional y depende de `ORACLE_PRODUCTION_ENABLED=true`. Esta documentación no contiene IP públicas ni valores de secretos.

## Componentes desplegados y configurados

| Componente | Configuración comprobable | Dato real pendiente |
|---|---|---|
| PWA | Vercel; URL pública [https://rimay-pet.vercel.app](https://rimay-pet.vercel.app); compilación React/Vite | Plan y región observados en consola: [COMPLETAR] |
| API | Servicio Docker `rimaypet-api` definido en `render.yaml`; blueprint declara plan Free; imagen basada en Node.js 24; health check `/health/ready`; Swagger en `/docs` | Región, plan efectivo, cantidad de instancias, límites de CPU/memoria y versión efectiva: [COMPLETAR] |
| Base de datos | Neon PostgreSQL con PostGIS; conexión TLS por variable de entorno | Región, versión efectiva, tamaño de cómputo, almacenamiento y plan: [COMPLETAR] |
| Medios | Adaptador S3 compatible con Cloudflare R2; bucket configurado como `rimaypet-media`; región del adaptador `auto` | Existencia y configuración real del bucket, URL pública, ubicación y cuotas: [COMPLETAR] |
| Worker | Job de GitHub Actions en `worker-programado.yml`, cron cada cinco minutos y opción manual `workflow_dispatch`; usa Node.js 24 y ejecuta una pasada | Confirmación y límites de la cuenta de Actions: [COMPLETAR] |

El servicio Docker declara el puerto 3000; Render proporciona `PORT` al proceso. El acceso público se realiza por HTTPS en los dominios de los proveedores. No se documentan direcciones IP ni puertos internos de Neon porque dependen de la configuración privada.

## Flujo de ejecución

1. El navegador descarga la PWA desde Vercel.
2. `frontend/vercel.json` reescribe `/api/v1/*` y `/health/*` hacia `https://rimaypet-api.onrender.com`. La aplicación usa rutas de API del mismo origen.
3. La API Node.js ejecuta los módulos del monolito modular y consulta PostgreSQL/PostGIS en Neon. Para medios, la API prepara URL firmadas y el navegador transfiere archivos directamente a Cloudflare R2.
4. El workflow programado inicia el mismo código del worker contra Neon cada cinco minutos. No hay un worker permanente en Render.
5. En la configuración del worker y de Render, `PUSH_SIMULADO=true`; por tanto, el flujo de demo no debe describirse como entrega real de Web Push.

Swagger responde en el dominio directo de la API, en `/docs`; el rewrite de Vercel no publica esa ruta bajo el dominio de la PWA.

## Variables de entorno

Se documentan nombres, nunca valores. Los valores se configuran en los paneles de cada proveedor o como secretos de GitHub Actions.

| Servicio | Nombres configurados |
|---|---|
| Render API | `DATABASE_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION`, `MEDIA_ADAPTER`, `REPLICA_ID`, `PUSH_SIMULADO`, `PUSH_SIMULADO_FALLA`, `PORT` |
| GitHub Actions worker | Secreto `NEON_DATABASE_URL`, disponible como `DATABASE_URL`; `PUSH_SIMULADO`, `PUSH_SIMULADO_FALLA` |
| GitHub Actions de publicación | `GITHUB_TOKEN` para GHCR |
| Despliegue Oracle opcional | Secretos `ORACLE_HOST_A`, `ORACLE_HOST_B`, `ORACLE_USER`, `ORACLE_SSH_PRIVATE_KEY`, `ORACLE_KNOWN_HOSTS`, `GHCR_PULL_TOKEN`; variables `ORACLE_PRODUCTION_ENABLED`, `ORACLE_DOMAIN`, `ORACLE_API_B_PRIVATE_IP`, `ORACLE_DB_PRIVATE_IP` |

No se deben copiar secretos a archivos versionados, capturas, salidas de CI ni esta documentación. El workflow Oracle no demuestra que esas variables estén configuradas o que haya servidores activos.

## CI y despliegue

`.github/workflows/ci.yml` ejecuta pruebas backend, lint de OpenAPI, auditoría de dependencias, construcción y pruebas de la PWA, y compilación de imagen Arm64 sin publicar. `produccion.yml` vuelve a usar CI, construye la PWA y publica imágenes de API/worker y respaldo en GHCR. Su job `desplegar` solo se ejecuta si `ORACLE_PRODUCTION_ENABLED` es `true`.

El despliegue B3 usa integración de Git de Render y Vercel: `render.yaml` configura `autoDeployTrigger: checksPass`, mientras que el `ignoreCommand` de Vercel consulta los checks del commit. Confirma los ajustes activos en los paneles; la configuración declarada en el repositorio no acredita por sí sola el estado de cada integración.

## Datos pendientes de confirmar

- Región, plan, cuotas y recursos efectivos de Vercel, Render, Neon, Cloudflare R2 y GitHub Actions: **[COMPLETAR]**.
- Versión efectiva de PostgreSQL/PostGIS, cantidad actual de instancias de API y configuración de almacenamiento de R2: **[COMPLETAR]**.
- Límite real de recursos Oracle en la consola: **[COMPLETAR]**. Oracle no forma parte de la topología B3 documentada como activa.
- El objetivo de 1000 usuarios concurrentes es un requisito de diseño, no un resultado medido en el despliegue actual. La evidencia de k6 y la capacidad soportada quedan **[COMPLETAR]**.

## Fuentes

- [render.yaml](../../render.yaml)
- [vercel.json](../../frontend/vercel.json)
- [Dockerfile](../../tecnologia/boilerplate-clean-architecture/Dockerfile)
- [worker-programado.yml](../../.github/workflows/worker-programado.yml)
- [ci.yml](../../.github/workflows/ci.yml)
- [produccion.yml](../../.github/workflows/produccion.yml)
- [Guía de despliegue B3](DESPLIEGUE-B3-RENDER-VERCEL.md)
