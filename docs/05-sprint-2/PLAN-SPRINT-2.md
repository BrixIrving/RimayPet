# Plan del Sprint 2: implementación y validación

## Qué pide el sprint y dónde se cubre

| # | Actividad del sprint | Dónde se cubre | Evidencia |
|---|---|---|---|
| 1 | Implementar el estilo arquitectónico | Monolito modular con dos réplicas, balanceador y worker (`docker-compose.yml`, `src/`) | Código, `docker compose up` funcionando |
| 2 | Aplicar el enfoque (Clean Architecture) | Cuatro capas por módulo y reglas R1 a R6 | Pruebas de arquitectura en verde |
| 3 | Especificaciones SDD | `docs/05-sprint-2/specs/` | Criterios con ID y tareas marcadas |
| 4 | Endpoints REST con OpenAPI/Swagger | `openapi.yaml` y Swagger UI en `/docs` | Captura de Swagger UI, validación con Redocly |
| 5 | Comportamiento de la base de datos y caché | `docs/05-sprint-2/evidencias/bd-y-cache.md` | `EXPLAIN ANALYZE` antes y después, aciertos de caché |
| 6 | SOLID y patrones | Código existente más adaptadores, y `docs/03-diseño-de-software/diseño-interno/` | Mapa de patrones a archivos |
| 7 | Pruebas con Jest y CI/CD | `src/pruebas/`, `.github/workflows/ci.yml` | `coverage/` y ejecución verde en GitHub Actions |
| 8 | Pruebas de los escenarios de calidad con k6 hasta 2000 usuarios | `k6/` y `PLANTILLA-EVIDENCIAS.md` | Salida real de k6, capturas de `docker stats` |

## Entregables

| Entregable | Archivo o lugar |
|---|---|
| Código fuente organizado según la arquitectura | `tecnologia/boilerplate-clean-architecture/src` |
| Primera versión funcional | Identidad, Perfiles, Alertas, Notificaciones y Publicaciones con feed |
| Documentación de la API | `openapi.yaml` y Swagger UI |
| Pruebas con Jest y reporte de cobertura | `npm test` y carpeta `coverage/` |
| Evidencias de validación de atributos de calidad | `docs/05-sprint-2/evidencias/` |

## Orden de trabajo

| Bloque | Qué se hace | Prompts |
|---|---|---|
| 0 | Entorno: Docker, PostgreSQL con PostGIS, dependencias, Jest | P0 |
| 1 | PostgreSQL de Perfiles y Alertas, unidad de trabajo y bandeja de salida | P1 |
| 2 | Identidad con JWT y filtro de la API | P2 |
| 3 | API Express, OpenAPI y Swagger UI | P3 |
| 4 | Notificaciones, Web Push y worker | P4 |
| 5 | Publicaciones, feed, caché, `NOTIFY` y dos réplicas con balanceador | P5 |
| 6 | Pruebas en Jest, cobertura y GitHub Actions | P6 |
| 7 | Análisis de base de datos y caché | P7 |
| 8 | Pruebas de carga y de los escenarios de calidad | P8 y P9 |
| 9 | Informe del sprint con las evidencias | (con apoyo del asistente de documentos) |

El bloque 6 se puede ir haciendo a lo largo de todos los demás: cada bloque debe dejar sus pruebas en Jest.

## Cómo medir sin engañarse
- **Dónde se corre k6:** desde otra máquina. Si k6 y la aplicación comparten computadora, el resultado mide esa computadora.
- **Entorno:** `docker-compose.yml` reproduce los límites del diseño (0,6 CPU y 1,5 GB para la réplica A, 0,3 CPU y 1,5 GB para la B, 0,6 CPU y 3 GB para PostgreSQL). Aun así es una simulación: si no se prueba en los servidores de Oracle, el informe debe decirlo.
- **2000 usuarios:** el diseño apunta a 1000. Lo esperable es que a 2000 se degrade; documentar dónde y por qué es evidencia válida.
- **Resultados:** se pegan tal cual salen. Si no cumplen el umbral, se reporta y se analiza la causa.

## Definición de terminado del sprint
- `npm test` en verde con cobertura de dominio y aplicación de 80 % o más.
- `docker compose up` levanta Caddy, dos réplicas de la API, el worker y PostgreSQL.
- Swagger UI muestra todos los endpoints implementados y el contrato pasa la validación.
- GitHub Actions en verde en una rama del repositorio.
- Las 10 evidencias (EQ-01 a EQ-10) completadas con resultados reales, cumplan o no.
