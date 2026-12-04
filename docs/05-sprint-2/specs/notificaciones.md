# Especificación: Notificaciones (HU05)

Entrega de alertas a los usuarios dentro del radio, mediante el worker y Web Push. Depende de Perfiles (fachada) y reacciona a eventos.

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-NOT-01 | `PUT /owners/me/push-subscription` guarda la suscripción de Web Push del usuario autenticado |
| CA-NOT-02 | Al recibir `MascotaPerdidaReportada` se envía un aviso solo a usuarios dentro del radio efectivo, con alertas activas y sin incluir al reportante |
| CA-NOT-03 | Un evento entregado dos veces no duplica los envíos (consumidor idempotente en PostgreSQL) |
| CA-NOT-04 | Si el servicio push falla, el evento se reintenta con retroceso exponencial y tras 5 intentos queda como fallido |
| CA-NOT-05 | Si el worker se detiene, la API sigue respondiendo y los eventos se entregan al reiniciarlo, sin pérdida (escenarios EQ-03 y EQ-04) |
| CA-NOT-06 | Varios workers pueden correr a la vez sin entregar un evento dos veces (`FOR UPDATE SKIP LOCKED`) |

## Plan técnico
- Reutilizar `ProcesarMascotaPerdidaReportada`; agregar `ServicioWebPush` con la biblioteca `web-push` y claves VAPID (variables de entorno), y un simulador configurable para pruebas y carga.
- **Datos** (`notificaciones`): `suscripciones_push(id_usuario, endpoint, claves, creado_en)`, `eventos_procesados(consumidor, id_evento)`.
- Punto de entrada `src/trabajador.ts`: ciclo de lectura de la bandeja de salida de PostgreSQL.

## Tareas técnicas
- [ ] T-NOT-01 Migración `notificaciones` y repositorios `pg`
- [ ] T-NOT-02 Despachador de PostgreSQL con `SKIP LOCKED`, reintentos y eventos fallidos (CA-NOT-04, 06)
- [ ] T-NOT-03 Adaptador `ServicioWebPush` y simulador
- [x] T-NOT-04 Ruta de suscripción (CA-NOT-01)
- [ ] T-NOT-05 Pruebas de integración de idempotencia y de caída del worker (CA-NOT-03, 05)
