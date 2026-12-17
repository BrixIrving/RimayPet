# Atributos de calidad

Escenario de diseño: durante la difusión de una alerta de mascota perdida, o ante el crecimiento de la comunidad hasta **1000 usuarios concurrentes**, el sistema recibe muchas solicitudes simultáneas (feed, mensajería y notificaciones). El supuesto histórico de dos servidores Oracle con 2 OCPU y 12 GB no ha sido confirmado en consola y no representa el despliegue B3 activo. La región y los recursos efectivos de Vercel, Render, Neon, R2 y GitHub Actions quedan **[COMPLETAR]**.

Las tácticas siguientes describen objetivos arquitectónicos. No afirman que el despliegue B3 tenga Caddy, dos réplicas Oracle, respaldo OCI ni Web Push real; su validación requiere evidencia específica.

Se priorizan cuatro atributos de calidad:

| ID | Atributo | Qué significa para RimayPet | Prioridad |
|---|---|---|---|
| **AC01** | **Escalabilidad** | Atender hasta 1000 usuarios concurrentes y poder crecer sin rehacer el sistema, repartiendo la carga entre réplicas de la API y reduciendo el trabajo con caché | Muy alta |
| **AC02** | **Disponibilidad** | Que una alerta se propague aunque falle un componente: reinicio automático, degradación controlada y recuperación sin perder eventos | Muy alta |
| **AC03** | **Seguridad** | Proteger cuentas, contraseñas, ubicación aproximada y comunicaciones: autenticación, autorización por propiedad y cifrado en tránsito | Alta |
| **AC04** | **Desplegabilidad** | Entregar cambios de forma rápida, automática y reversible, y poder reconstruir el entorno desde cero | Alta |

Otros atributos del análisis anterior no desaparecen: el **rendimiento** se mide dentro de la escalabilidad (los tiempos de respuesta con 1000 usuarios), la **mantenibilidad** queda asegurada por el estilo de monolito modular y el enfoque de Clean Architecture, y la **observabilidad** es una táctica transversal de disponibilidad y desplegabilidad.

## Tácticas por atributo

| Atributo | Táctica | Cómo se aplica |
|---|---|---|
| Escalabilidad | Réplicas de la API sin estado | El JWT evita sesiones en memoria: dos réplicas de la API, una por servidor, atienden cualquier solicitud |
| Escalabilidad | Balanceador de carga | Caddy reparte las solicitudes entre las réplicas con la política `least_conn` y comprueba su salud |
| Escalabilidad | Caché | Caché en memoria del feed (vence a los 30 s) con invalidación entre réplicas mediante `NOTIFY` de PostgreSQL |
| Escalabilidad | Paginación e índices | El feed y los mensajes se piden por cursor, de 20 a 50 elementos, con índices por fecha y espaciales |
| Escalabilidad | Procesamiento asíncrono | Un worker aparte entrega las notificaciones mediante la bandeja de salida |
| Escalabilidad | Medios fuera de la API | Las fotos y videos van directo a Cloudflare R2 con URL firmadas |
| Disponibilidad | Reinicio automático y salud | Política de reinicio de Docker y rutas `/health/live` y `/health/ready` |
| Disponibilidad | Redundancia de la API | Si una réplica cae, el balanceador deja de enviarle solicitudes |
| Disponibilidad | Degradación controlada | Si cae el worker, la API sigue y los eventos esperan en la bandeja de salida |
| Disponibilidad | Reintentos con retroceso e interruptor de circuito | Entrega de push con hasta 5 intentos; se deja de llamar al servicio mientras falla |
| Disponibilidad | Respaldos | `pg_dump` nocturno hacia Oracle Object Storage y simulacro de restauración |
| Seguridad | Autenticación y autorización | JWT RS256 de 15 minutos, renovación rotada y comprobación de propiedad en cada recurso |
| Seguridad | Contraseñas y secretos | Argon2id; secretos en variables de entorno y en los secretos de GitHub, nunca en el repositorio |
| Seguridad | Defensa en profundidad | HTTPS con Caddy, cabeceras de seguridad, CORS restringido, validación de entrada y límite de tasa |
| Seguridad | Privacidad de la ubicación | Se guarda solo una ubicación aproximada y con consentimiento |
| Desplegabilidad | Un artefacto reproducible | Una imagen Docker para Arm que sirve a la API y al worker con distinto comando |
| Desplegabilidad | Configuración por entorno | Variables de entorno, sin cambiar código entre entornos |
| Desplegabilidad | Migraciones versionadas | Los cambios de base de datos se aplican automáticamente y en orden al desplegar |
| Desplegabilidad | Entrega continua con regreso atrás | Pipeline que construye, prueba, despliega, verifica y vuelve a la versión anterior si falla |

Los escenarios medibles de cada atributo están en [08-escenarios-atributos-calidad.md](08-escenarios-atributos-calidad.md).
