<p align="center"><img src="img/rimaypet-logo.png" alt="RimayPet" width="360"></p>

# RimayPet

Red social para dueños de mascotas de Ayacucho, con alertas geolocalizadas de mascotas perdidas. *Rimay* significa «hablar» en quechua.

**Curso:** Arquitectura de Software [IS-488] · Semestre 2026-II · Universidad Nacional de San Cristóbal de Huamanga.

## Despliegue actual

La demo activa usa servicios gestionados. La topología Oracle de dos servidores es una alternativa de despliegue, no el entorno que sirve el dominio actual.

| Componente | Servicio actual | Función |
|---|---|---|
| PWA | [Vercel](https://rimay-pet.vercel.app/) | Interfaz React instalable |
| API | Render, `rimaypet-api.onrender.com` | API Node.js 24 y Swagger en `/docs` |
| Base de datos | Neon | PostgreSQL con PostGIS |
| Medios | Cloudflare R2 | Almacenamiento de imágenes |
| Worker | GitHub Actions | Procesa la bandeja de salida en ejecuciones programadas cada cinco minutos |
| CI/CD | GitHub Actions, integración de Render y Vercel | Ejecuta verificaciones; Render y Vercel esperan que los checks pasen |

La API y el worker usan PostgreSQL. El worker programado no es un proceso permanente y las notificaciones push están en modo simulado en la configuración de demo. Los planes, regiones, cuotas y tamaños reales de los servicios deben confirmarse en sus consolas; están registrados como `[COMPLETAR]` en [ARQUITECTURA-IMPLEMENTADA.md](docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md). No se afirma una capacidad de usuarios concurrentes sin una prueba de carga medida.

El workflow [produccion.yml](.github/workflows/produccion.yml) publica imágenes Arm64 en GitHub Container Registry. Su job de despliegue a Oracle solo se ejecuta cuando `ORACLE_PRODUCTION_ENABLED` es `true`; no debe confundirse con el despliegue B3 activo.

## Arquitectura

RimayPet es un monolito modular con Clean Architecture dentro de los módulos identidad, perfiles, publicaciones, mensajería, alertas y notificaciones, además del núcleo compartido. La aplicación usa TypeScript, PostgreSQL/PostGIS, REST y WebSocket.

| Decisión | Descripción |
|---|---|
| Estilo | Monolito modular |
| Enfoque | Clean Architecture por módulo |
| Desarrollo | Desarrollo guiado por especificaciones (SDD) |
| Pruebas | Unitarias, de integración y de arquitectura |
| Requisito de escalabilidad | El objetivo de diseño es atender hasta 1000 usuarios concurrentes; no está certificado para el despliegue B3 |

## Ejecutar en local

Requisitos: Node.js 24 o superior y Docker Desktop para ejecutar la API con PostgreSQL.

### Pruebas y demo de consola

Desde PowerShell, en la raíz del repositorio:

```powershell
cd tecnologia\boilerplate-clean-architecture
npm ci
npm test
npm run demo
```

Las pruebas de integración PostgreSQL se ejecutan cuando `DATABASE_URL` apunta a una base de pruebas disponible; no apuntes las pruebas a producción.

### PWA y API local

En una terminal, inicia PostgreSQL, las dos réplicas locales de API, el worker y Caddy mediante Compose:

```powershell
cd tecnologia\boilerplate-clean-architecture
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run claves:desarrollo
docker compose up --build
```

En otra terminal, inicia Vite:

```powershell
cd frontend
npm ci
npm run dev
```

Abre `http://localhost:5173`. Vite reenvía las rutas de API al Caddy local en el puerto 8080. Los archivos `.env` y `.dev-keys/` son locales y están excluidos de Git.

## Datos para la demostración

El script usa únicamente endpoints públicos de la API. Crea las cuentas de presentación si faltan, acepta `409` si ya existen, inicia sesión, actualiza sus ubicaciones y asegura la mascota `Canela`. Usa las cuentas `demo.duenio.presentacion@rimaypet.test` y `demo.vecino.presentacion@rimaypet.test`, sin modificar las cuentas demo anteriores. La clave se toma de `DEMO_CLAVE`; no la escribas en el repositorio.

Desde PowerShell:

```powershell
cd tecnologia\boilerplate-clean-architecture
$secure = Read-Host "Clave nueva para las cuentas de presentación (mínimo 10 caracteres)" -AsSecureString
$env:DEMO_CLAVE = [System.Net.NetworkCredential]::new("", $secure).Password
node scripts/preparar-demo.mjs https://rimay-pet.vercel.app
Remove-Item Env:DEMO_CLAVE -ErrorAction SilentlyContinue
```

El argumento es el origen público de la PWA, sin `/api/v1` ni rutas adicionales. El script muestra un resumen de las cuentas y la mascota creadas o ya existentes.

## Mensajería en tiempo real

Como la PWA y la API están en dominios distintos, configura `VITE_WS_URL` durante la compilación con la URL segura de WebSocket de la API, por ejemplo `wss://rimaypet-api.onrender.com/ws`, y vuelve a desplegar la PWA. En el entorno de la API, limita `WS_ALLOWED_ORIGINS` a los orígenes autorizados, separados por comas. El token se envía en el primer mensaje WebSocket de autenticación; no lo incluyas en la URL.

## Despliegue y documentación

Para reproducir la topología B3, sigue [PROCEDIMIENTO-DESPLIEGUE.md](docs/06-sprint-3/PROCEDIMIENTO-DESPLIEGUE.md) y consulta la [guía B3](docs/06-sprint-3/DESPLIEGUE-B3-RENDER-VERCEL.md). La arquitectura observada, las variables necesarias y los datos pendientes están en [ARQUITECTURA-IMPLEMENTADA.md](docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md).

La documentación C4 está en [docs/04-modelo-c4/](docs/04-modelo-c4/). Las imágenes PNG y SVG de niveles 1 a 3 todavía requieren redibujarse; las fuentes Mermaid actuales están en sus archivos Markdown.

## Estructura del repositorio

```text
RimayPet/
├── docs/
│   ├── 01-analisis-de-sistema/
│   ├── 02-arquitectura-software/
│   ├── 03-diseño-de-software/
│   ├── 04-modelo-c4/
│   └── 06-sprint-3/
├── frontend/                         PWA React y pruebas
├── tecnologia/
│   └── boilerplate-clean-architecture/ API, worker, migraciones y Compose local
├── .github/workflows/                CI, publicación y worker programado
└── img/                              Diagramas y recursos visuales
```
