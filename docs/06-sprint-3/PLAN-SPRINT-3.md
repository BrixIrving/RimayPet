# Plan del Sprint 3: integración y despliegue

## Estado actualizado

Al 17 de diciembre de 2026, B3 está desplegado y las solicitudes de lectura a la PWA, salud y Swagger respondieron HTTP 200. Hay una ejecución exitosa de CI y una ejecución exitosa del worker programado; el flujo extremo a extremo y los datos de recursos/región aún requieren evidencia. Oracle sigue siendo una ruta opcional, no la infraestructura pública activa. El detalle está en [PLANTILLA-EVIDENCIAS-S3.md](PLANTILLA-EVIDENCIAS-S3.md).

## Qué pide la guía y dónde se cubre

| Entregable de la guía | Cómo se cubre | Evidencia |
|---|---|---|
| 1. Proyecto integrado y desplegado, accesible por URL pública | Alternativa B3: PWA Vercel + API Render + worker programado de GitHub Actions + PostgreSQL/PostGIS Neon + medios Cloudflare R2 | URL pública que abre desde otro dispositivo |
| 2. Plataforma de despliegue (proveedor, servicio y componentes) | GitHub para CI/CD; Vercel, Render, Neon y Cloudflare R2 | Tabla de componentes (PLANTILLA-EVIDENCIAS-S3.md) y [guía B3](DESPLIEGUE-B3-RENDER-VERCEL.md) |
| 3. Documentación técnica actualizada | Arquitectura implementada, C4 con lo desplegado, configuración y procedimiento | `docs/06-sprint-3/` y `docs/04-modelo-c4/` actualizados |
| 4. Repositorio Git actualizado | Código, documentación, configuración y scripts; compartido con Lizbeth.jaico@unsch.edu.pe | Repositorio con commits por tarea y flujo de Actions verde |

**Regla de la guía:** el proyecto debe estar desplegado y operativo durante la presentación. No bastan capturas, diagramas ni código.

## Bloques de trabajo

| Bloque | Qué se hace | Quién | Cuándo |
|---|---|---|---|
| A | Cuenta y capacidad de Oracle, red y dos instancias (ver `GUIA-ORACLE-PASO-A-PASO.md`) | Tú | Bloqueado: no hay servidores disponibles |
| A2 | Activar alternativa B3 con GitHub, Vercel, Render, Neon y R2 | Tú y Antigravity | Desplegado; cuotas y regiones por completar |
| B | Frontend mínimo (PWA) con sus pruebas | Antigravity (prompt F1) | En paralelo con A |
| C | Integración con Caddy: servir la PWA, rutas, cabecera de réplica (F2) | Antigravity | Después de B |
| D | Ajustes de producción: respaldo parametrizable, variables, verificación (F3, F4) | Antigravity | Después de C |
| E | Crear cuentas/servicios gestionados, subdominios gratuitos y secretos (ver guía B3) | Tú | Servicios activos; planes, regiones y recursos por completar |
| F | Primer despliegue B3 y verificación del flujo completo | Tú y Antigravity | Desplegado; health verificado, flujo extremo a extremo pendiente de evidencia |
| G | Documentación y repositorio (F5, F6) | Antigravity y tú | En curso; ver estado de T-DOC-01 a T-DOC-07 |
| H | Ensayos de la demo (`GUION-DEMO-5-MIN.md`) y lista de verificación | Tú | Pendiente |

## Orden recomendado de los prompts
F0 (revisión) → F1 (frontend) → F2 (Caddy y rutas) → F3 (producción) → F4 (verificación en CI) → F5 (documentación) → F6 (repositorio). Un commit por tarea y `npm test` en verde en cada paso.

## Lo que más puede salir mal
| Riesgo | Señal | Respuesta |
|---|---|---|
| Oracle no da capacidad Arm | Error de capacidad al crear la instancia | Reintentar, cambiar dominio de disponibilidad, plan B |
| Certificado HTTPS no se emite | Caddy registra errores de ACME | Revisar DNS, puertos 80 y 443 en la lista de seguridad **y** en iptables |
| El primer despliegue falla | El flujo termina en rojo; no hay imagen anterior a la cual volver | Revisar `docker compose logs`; corregir y volver a ejecutar |
| El servicio de respaldo no se pone sano | `--wait` agota el tiempo en el servidor B | Usar `BACKUP_MODE=local` hasta configurar el bucket (prompt F3) |
| La red del aula falla durante la demo | La URL no abre | Compartir internet desde el teléfono; plan de contingencia del guion |

## Definición de terminado del sprint
- La URL pública y las rutas de salud respondieron por HTTPS en la verificación de lectura; falta guardar captura y completar la evidencia de instalación de la PWA.
- El flujo completo (registro, mascota, reporte, estado público y aviso del worker) requiere evidencia de extremo a extremo.
- CI y el worker programado tienen ejecuciones exitosas; el despliegue automático B3 depende de sus integraciones configuradas en Vercel y Render. El workflow Oracle es condicional.
- Documentación y repositorio actualizados; el repositorio es público. Quedan tareas de documentación marcadas pendientes en la especificación.
- Demo ensayada y lista de verificación completa: pendiente.
