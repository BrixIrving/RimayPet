# Plan del Sprint 3: integración y despliegue

## Qué pide la guía y dónde se cubre

| Entregable de la guía | Cómo se cubre | Evidencia |
|---|---|---|
| 1. Proyecto integrado y desplegado, accesible por URL pública | PWA + API (dos réplicas) + worker + PostgreSQL en los dos servidores, con HTTPS | URL pública que abre desde otro dispositivo |
| 2. Plataforma de despliegue (proveedor, servicio y componentes) | Oracle Cloud (Free Tier, instancias Ampere A1) con Docker Compose; imágenes en GitHub Container Registry | Tabla de componentes por servidor (PLANTILLA-EVIDENCIAS-S3.md) |
| 3. Documentación técnica actualizada | Arquitectura implementada, C4 con lo desplegado, configuración y procedimiento | `docs/06-sprint-3/` y `docs/04-modelo-c4/` actualizados |
| 4. Repositorio Git actualizado | Código, documentación, configuración y scripts; compartido con Lizbeth.jaico@unsch.edu.pe | Repositorio con commits por tarea y flujo de Actions verde |

**Regla de la guía:** el proyecto debe estar desplegado y operativo durante la presentación. No bastan capturas, diagramas ni código.

## Bloques de trabajo

| Bloque | Qué se hace | Quién | Cuándo |
|---|---|---|---|
| A | Cuenta de Oracle, límites reales, claves SSH, red y las dos instancias (ver `GUIA-ORACLE-PASO-A-PASO.md`) | Tú | **Hoy** |
| A2 | Decidir el plan B si no hay capacidad (ver `PLAN-B-DESPLIEGUE.md`) | Tú | Al segundo día sin servidor |
| B | Frontend mínimo (PWA) con sus pruebas | Antigravity (prompt F1) | En paralelo con A |
| C | Integración con Caddy: servir la PWA, rutas, cabecera de réplica (F2) | Antigravity | Después de B |
| D | Ajustes de producción: respaldo parametrizable, variables, verificación (F3, F4) | Antigravity | Después de C |
| E | Preparar los servidores, dominio, secretos y GitHub (guía) | Tú | Cuando existan los servidores |
| F | Primer despliegue y verificación (`verificar-despliegue.sh`) | Tú | Después de D y E |
| G | Documentación y repositorio (F5, F6) | Antigravity y tú | Mientras se despliega |
| H | Ensayos de la demo (`GUION-DEMO-5-MIN.md`) y lista de verificación | Tú | Los dos días previos |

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
- La URL pública abre con HTTPS válido desde otro dispositivo y la PWA es instalable.
- El flujo completo (registro, mascota, reporte, estado público y aviso del worker) funciona en producción.
- El flujo de GitHub Actions publica la imagen y despliega con verificación.
- Documentación y repositorio actualizados y compartidos con la docente.
- Demo ensayada y con la lista de verificación completa.
