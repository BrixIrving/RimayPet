# Componentes arquitectónicos

![Componentes y comunicación](../../img/componentes.png)

| Componente | Tecnología | Responsabilidad | Ubicación |
|---|---|---|---|
| **PWA** | React | Interfaz web instalable para dueños y moderadores | Navegador; archivos estáticos servidos por Caddy |
| **Caddy** | Caddy 2 | Balanceador de carga (`least_conn`), HTTPS automático y archivos de la PWA | Servidor 1 |
| **API (réplicas A y B)** | Node.js + TypeScript | Monolito modular con seis módulos; caché del feed en memoria | Servidores 1 y 2 |
| **Worker de eventos** | Node.js (mismo código que la API) | Despachador de la bandeja de salida y módulo de Notificaciones | Servidor 1 |
| **PostgreSQL + PostGIS** | PostgreSQL | Base de datos: un esquema por módulo, bandeja de salida y `LISTEN/NOTIFY` | Servidor 2 |
| **Cloudflare R2** | Servicio externo | Fotos, videos y carnets (10 GB gratuitos al mes) | Externo |
| **Web Push** | Servicio del navegador | Entrega de notificaciones al dispositivo | Externo |
| **Oracle Object Storage** | Servicio de Oracle | Respaldos nocturnos de la base de datos (20 GB gratuitos) | Externo |
| **GitHub Actions** | Servicio externo | Pipeline de integración y entrega continua | Externo |

## Canales de comunicación

| Canal | Cuándo se usa | Contrato | Garantías |
|---|---|---|---|
| Cliente a Caddy (HTTPS) | Todo el tráfico del usuario | TLS automático | Cifrado en tránsito |
| Caddy a API (HTTP en red privada) | Reparto entre réplicas | `least_conn` y comprobación de `/health/ready` | Una réplica caída deja de recibir tráfico |
| Cliente a API (REST) | Operaciones de los usuarios | OpenAPI, JSON, versión en la ruta, errores RFC 9457 | Idempotencia al reportar alertas; Bearer JWT |
| Cliente y API (WebSocket) | Mensajería en tiempo real | Mensajes JSON con tipo e identificador; autenticación en el handshake | Latido de 30 s; reconexión con espera creciente |
| Módulo a módulo (síncrono) | Consultas necesarias para responder | Llamada a la fachada con DTO inmutables | En proceso, sin red; sin compartir entidades ni tablas |
| Módulo a módulo (asíncrono) | Efectos que pueden ocurrir después | Evento guardado en la bandeja de salida | Al menos una entrega; consumidores idempotentes |
| API a PostgreSQL | Persistencia | SQL parametrizado; una transacción por caso de uso | ACID; esquema propio por módulo |
| Entre réplicas de la API | Invalidar la caché y repartir mensajes WebSocket | `LISTEN/NOTIFY` de PostgreSQL | Notificación en menos de 2 s |
| Cliente a R2 | Subida y descarga de medios | URL firmada emitida por la API con tipo y tamaño permitidos | La API no transporta archivos |
| Worker a Web Push | Entrega de notificaciones | HTTPS con claves VAPID | Reintentos e interruptor de circuito; no bloquea la API |
| Worker a PostgreSQL | Leer la bandeja de salida | `FOR UPDATE SKIP LOCKED` | Varios despachadores sin duplicar entregas |

## Protocolo de la bandeja de salida

1. El caso de uso guarda el cambio de negocio **y** el evento en la misma transacción (`UnidadDeTrabajo`).
2. El despachador del worker lee los eventos pendientes.
3. Entrega cada evento a los suscriptores y lo marca como procesado.
4. Cada consumidor registra el identificador del evento procesado, para ser idempotente.
5. Si falla, reintenta; tras 5 intentos el evento pasa a la tabla de eventos fallidos y se registra una alerta.

Está implementado y probado con adaptadores en memoria en `tecnologia/boilerplate-clean-architecture/src/compartido/eventos`.

## Catálogo de eventos

| Evento | Productor | Consumidor | Efecto |
|---|---|---|---|
| UsuarioRegistrado | Identidad | Perfiles | Crea el perfil del dueño |
| MascotaPerdidaReportada | Alertas | Notificaciones | Push a los usuarios dentro del radio efectivo |
| AvistamientoRegistrado | Alertas | Notificaciones | Push al dueño de la mascota |
| EstadoReporteCambiado | Alertas | Notificaciones | Avisa que la mascota fue encontrada |
| MensajeEnviado | Mensajería | Notificaciones | Push si el destinatario está desconectado |
| PublicacionCreada | Publicaciones | (versión 1.1) | Notificará a los seguidores |

## Caché del feed

La caché vive en la memoria de cada réplica con vencimiento de 30 s (patrón «cache-aside»). Al publicar, la réplica que atiende la solicitud emite `NOTIFY cache_feed` y todas invalidan la entrada, de modo que ninguna réplica sirve datos desactualizados por más de unos segundos.

## ¿Qué ocurre si falla un componente?

| Falla | Efecto | Respuesta del sistema |
|---|---|---|
| Una réplica de la API | Menor capacidad | Caddy la excluye en 30 s o menos y Docker la reinicia |
| El worker | Las notificaciones se retrasan | La API sigue; los eventos esperan en la bandeja y se entregan al recuperarse |
| El servicio push | No llegan avisos | Reintentos con retroceso; el evento queda pendiente |
| PostgreSQL | La API no puede operar | Docker lo reinicia; si se pierde el servidor, restauración desde el respaldo (pérdida máxima de 24 h) |
| Caddy o el servidor 1 | La entrada deja de responder | Punto único de fallo aceptado por el costo cero; reinicio automático y guía de recuperación |
