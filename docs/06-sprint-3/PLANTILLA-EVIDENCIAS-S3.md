# Plantilla de evidencias del Sprint 3

Se completa con datos reales.

## Plataforma de despliegue
| Dato | Valor |
|---|---|
| Proveedor y servicio | Plan B3: Vercel (PWA), Render (API), GitHub Actions (worker programado), Neon (PostgreSQL/PostGIS), Cloudflare R2 (medios) |
| Región o ubicación observada en cada proveedor | Pendiente de crear servicios |
| Cuotas gratuitas observadas en las consolas | Pendiente de crear servicios |
| Servicios (nombre, plan, recurso y versión) | Pendiente de crear servicios |
| URL pública PWA / API / R2 | Pendiente de asignación |
| Código y CI/CD | GitHub Actions; ejecución real pendiente |
| Fecha del despliegue y commit | |

## Componentes desplegados
| Servidor | Componente | Imagen o versión | Puerto | Estado verificado |
|---|---|---|---|---|
| Vercel | PWA estática y rewrites same-origin | | HTTPS | Pendiente |
| Render | API (una instancia gratuita para demo) | | HTTPS | Pendiente |
| GitHub Actions | Worker de bandeja (ejecución programada cada cinco minutos) | | — | Pendiente |
| Neon | PostgreSQL con PostGIS | | TLS | Pendiente |
| Cloudflare R2 | Bucket Standard para medios | | HTTPS | Pendiente |

## Evidencias a guardar
| Evidencia | Archivo | ¿Hecha? |
|---|---|---|
| URL pública abierta con el candado de HTTPS | `evidencias/https.png` | |
| PWA instalable (captura del navegador) | `evidencias/pwa.png` | |
| Salida de `verificar-despliegue.sh` | `evidencias/verificacion.txt` | |
| `docker compose ps` de ambos servidores | `evidencias/compose-ps.txt` | |
| Registros del worker durante una alerta | `evidencias/worker.log` | |
| Dos solicitudes con `X-Replica-Id` distinto | `evidencias/replicas.txt` | |
| Flujo de GitHub Actions en verde | `evidencias/actions.png` | |
| Despliegue defectuoso simulado y regreso (EQ-09) | `evidencias/rollback.txt` | |
| Repositorio compartido con la docente | `evidencias/compartido.png` | |

## Integración: flujo extremo a extremo
| Paso | Resultado esperado | Resultado real |
|---|---|---|
| 1. Registrarse e iniciar sesión | Token emitido | |
| 2. Crear mascota y fijar ubicación | 201 y 204 | |
| 3. Reportar mascota perdida | 201 en 1 s o menos | |
| 4. Abrir el estado público sin sesión | Estado `perdida` | |
| 5. Worker procesa el evento | Registro en el worker | |
| 6. Marcar como encontrada | Estado `encontrada` | |

## Observaciones y problemas encontrados
