# Plantilla de evidencias del Sprint 3

Se completa con datos reales.

## Plataforma de despliegue
| Dato | Valor |
|---|---|
| Proveedor y servicio | Oracle Cloud Infrastructure, Compute (Ampere A1) |
| Región de origen | |
| Límite gratuito observado en la consola (núcleos y memoria A1) | |
| Instancias (nombre, forma, recursos, sistema operativo) | |
| Dominio público | |
| Registro de imágenes | GitHub Container Registry |
| Fecha del despliegue y commit | |

## Componentes desplegados
| Servidor | Componente | Imagen o versión | Puerto | Estado verificado |
|---|---|---|---|---|
| A | Caddy (balanceador, HTTPS, PWA) | | 80, 443 | |
| A | API réplica A | | 3000 (interno) | |
| A | Worker | | — | |
| B | PostgreSQL con PostGIS | | 5432 (solo red privada) | |
| B | API réplica B | | 3000 (interno) | |
| B | Respaldo | | — | |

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
