# Especificación: Alertas (HU04, HU16, HU17, HU18)

Reportes de mascota perdida, avistamientos, estado y consulta pública del estado. Depende de Perfiles (fachada).

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-ALE-01 | `POST /alerts` reporta una mascota del usuario con ubicación y radio de 0,5 a 20 km y responde 201 con `id` y estado `perdida` |
| CA-ALE-02 | Reportar la mascota de otro usuario responde 403 y no publica ningún evento |
| CA-ALE-03 | Datos no válidos responden 422 y no publican eventos |
| CA-ALE-04 | El reporte y el evento `MascotaPerdidaReportada` se guardan en la misma transacción de PostgreSQL |
| CA-ALE-05 | La API responde en 1 s o menos (percentil 95) sin esperar el envío de notificaciones (escenario EQ-05) |
| CA-ALE-06 | Con la cabecera `Idempotency-Key` repetida no se crea un segundo reporte |
| CA-ALE-07 | `PATCH /alerts/{id}/status` solo lo ejecuta el propietario; `encontrada` es definitivo; se publica `EstadoReporteCambiado` |
| CA-ALE-08 | `POST /alerts/{id}/sightings` registra un avistamiento de un usuario autenticado y publica `AvistamientoRegistrado` |
| CA-ALE-09 | `GET /alerts/{id}/status` es público (sin sesión) y no expone datos personales ni ubicación exacta |
| CA-ALE-10 | El estado público se sirve desde caché (vencimiento de 15 s) y se invalida al cambiar el estado |

## Plan técnico
- Reutilizar el código existente (`ReporteMascotaPerdida`, casos de uso, controlador) y agregar `RegistrarAvistamiento` y `ConsultarEstado` con caché.
- **Datos** (`alertas`): `reportes(id, id_mascota, id_propietario, nombre_mascota, descripcion, ubicacion geography, radio_km, estado, creado_en, clave_idempotencia único)`, `avistamientos(id, id_reporte, id_usuario, ubicacion aproximada, creado_en)`.
- Puertos: `RepositorioReportes`, `ConsultaMascotas` (adaptador sobre la fachada de Perfiles), `UnidadDeTrabajo` (transacción `pg`), `CacheEstado`.
- Eventos: `MascotaPerdidaReportada`, `AvistamientoRegistrado`, `EstadoReporteCambiado`.

## Tareas técnicas
- [x] T-ALE-01 Migración `alertas` y repositorio `pg`
- [x] T-ALE-02 `UnidadDeTrabajo` con transacciones `pg` y bandeja de salida en PostgreSQL (CA-ALE-04)
- [x] T-ALE-03 Idempotencia de `POST /alerts` (CA-ALE-06)
- [x] T-ALE-04 `RegistrarAvistamiento` (CA-ALE-08)
- [x] T-ALE-05 Estado público con caché cache-aside e invalidación (CA-ALE-09, 10)
- [x] T-ALE-06 Pruebas de integración y de contrato; actualizar `openapi.yaml`
- [ ] T-ALE-07 Prueba de tiempo de respuesta (CA-ALE-05) con k6

> `CA-ALE-04`, `CA-ALE-06`, `CA-ALE-08` y `CA-ALE-10` pasaron contra PostgreSQL/PostGIS, incluida la idempotencia concurrente y la invalidación entre réplicas; `T-ALE-06` pasó las pruebas de contrato y lint de OpenAPI. T-ALE-07 (prueba k6 de latencia de `POST /alerts`) sigue pendiente: k6 está disponible y el smoke pasó, pero la progresiva ejecutada solo consulta feed/estado/mascotas; falta medir el endpoint de alertas con `alerta-pico.js`.
