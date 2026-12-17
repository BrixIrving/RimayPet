<p align="center"><img src="img/rimaypet-logo.png" alt="RimayPet" width="360"></p>

# RimayPet · Arquitectura de software

Red social para dueños de mascotas de Ayacucho, con alerta geolocalizada de mascotas perdidas. *Rimay* significa «hablar» en quechua.

**Curso:** Arquitectura de Software [IS-488] · Semestre 2026-II · Universidad Nacional de San Cristóbal de Huamanga
**Entregable:** primer sprint, documentación completa y corte vertical ejecutable.

## Decisiones principales

| Aspecto | Decisión |
|---|---|
| Estilo arquitectónico | **Monolito modular** (seis módulos de negocio y un núcleo compartido) |
| Enfoque interno | **Clean Architecture** en cada módulo: dominio, aplicación, presentación e infraestructura |
| Metodología | Desarrollo guiado por especificaciones (SDD) |
| Entrega | CI/CD con GitHub Actions e imagen Docker única para Arm |
| Pruebas | Unitarias, de casos de uso, de arquitectura, de integración, de seguridad y de carga |
| Atributos de calidad | **Escalabilidad, disponibilidad, seguridad y desplegabilidad** |
| Capacidad | Hasta **1000 usuarios concurrentes** sobre los dos servidores del plan gratuito de Oracle |

## Distribución para 1000 usuarios concurrentes

| Servidor (Oracle Arm, 1 OCPU y 6 GB) | Contenedores |
|---|---|
| 1 · aplicación y entrada | Caddy (balanceador y HTTPS), API réplica A, worker de eventos |
| 2 · datos y aplicación | PostgreSQL + PostGIS, API réplica B |

Réplicas de la API, balanceador y caché en memoria con invalidación entre réplicas: con esos tres elementos el pico del perfil normal (300 solicitudes por segundo) usa el 46 % de la capacidad estimada. Ver `docs/02-arquitectura-software/arquitectura-inicial.md`.

## Estructura del repositorio

```text
RimayPet-arquitSoft-main/
├── README.md
├── docs/
│   ├── 01-analisis-de-sistema/       actores, historias, requisitos, calidad, restricciones, drivers, ADR y escenarios
│   ├── 02-arquitectura-software/     arquitectura inicial, componentes, enfoque y estilo
│   ├── 03-diseño-de-software/
│   │   └── diseño-interno/           módulos, patrones y principios de diseño
│   └── 04-modelo-c4/                 niveles 1 a 4
├── img/                              diagramas (fuentes-svg/ contiene los editables)
└── tecnologia/
    └── boilerplate-clean-architecture/   monolito modular ejecutable (corte vertical de Alertas)
```

## Cómo leerlo

1. `docs/01-analisis-de-sistema`: qué debe resolver el sistema y qué lo condiciona.
2. `docs/02-arquitectura-software`: la organización global, los módulos y la distribución en los servidores.
3. `docs/03-diseño-de-software`: cómo se construye cada módulo por dentro.
4. `docs/04-modelo-c4`: la arquitectura en cuatro niveles de detalle.
5. `tecnologia/boilerplate-clean-architecture`: el código que lo demuestra (`npm test`, `npm run demo`).

## Preparar datos para la demostración

El script usa únicamente endpoints públicos de la API. Crea las cuentas de presentación si faltan, acepta `409` si ya existen, inicia sesión, actualiza sus ubicaciones y asegura la mascota `Canela`. Usa las cuentas nuevas `demo.duenio.presentacion@rimaypet.test` y `demo.vecino.presentacion@rimaypet.test`, sin modificar las cuentas demo anteriores. La clave se toma de `DEMO_CLAVE`; no la escribas en el repositorio. Si el perfil todavía no existe porque el worker no ha procesado el evento de registro, espera y reintenta la ubicación hasta 10 minutos.

Desde la raíz del repositorio, configura `DEMO_CLAVE` en el entorno de la terminal y ejecuta. En PowerShell:

```powershell
cd tecnologia\boilerplate-clean-architecture
$secure = Read-Host "Clave nueva para las cuentas de presentación (mínimo 10 caracteres)" -AsSecureString
$env:DEMO_CLAVE = [System.Net.NetworkCredential]::new("", $secure).Password
node scripts/preparar-demo.mjs https://mi-dominio
Remove-Item Env:DEMO_CLAVE -ErrorAction SilentlyContinue
```

El argumento es el origen de la API (por ejemplo, `https://rimay-pet.vercel.app`), sin `/api/v1` ni rutas adicionales. Usa la clave ingresada para iniciar sesión en ambas cuentas. El script muestra un resumen de las cuentas y la mascota creadas o ya existentes.

## Experiencia social y mensajería

La aplicación ofrece inicio con publicaciones, exploración y seguimiento de mascotas, edición de perfil/cuenta y conversaciones directas con entrega en tiempo real. Si la PWA y la API se publican en dominios distintos, configura en el entorno de compilación del frontend `VITE_WS_URL` con la URL WebSocket segura de la API, por ejemplo `wss://rimaypet-api.onrender.com/ws`, y vuelve a desplegar. Si compartes el backend con varios orígenes, limita `WS_ALLOWED_ORIGINS` en su entorno a los orígenes autorizados, separados por comas. Si frontend y API comparten dominio, la interfaz usa `/ws`. El token se envía en el primer mensaje WebSocket de autenticación; no lo pongas en la URL.

## Alcance del primer sprint

| Entregable | Estado |
|---|---|
| Análisis del sistema: 25 historias de usuario en 6 épicas, 15 requisitos, 4 atributos de calidad, 13 ADR y 10 escenarios | Completo |
| Arquitectura: estilo, enfoque, módulos definidos, comunicación entre componentes y distribución en dos servidores | Completo |
| Diseño de software: módulos, patrones y principios | Completo |
| Modelo C4, niveles 1 a 4 | Completo |
| Corte vertical (reportar una mascota perdida y avisar a los usuarios cercanos) con 25 pruebas, incluidas las de arquitectura | Completo con adaptadores en memoria |
| Adaptadores de PostgreSQL, caché, filtro JWT, Web Push y los módulos Identidad, Publicaciones y Mensajería | Implementados en la base actual |
| Experiencia social y cuenta del Sprint 3, conforme a `docs/06-sprint-3/specs/red-social-y-cuenta.md` | Implementada y validada |
