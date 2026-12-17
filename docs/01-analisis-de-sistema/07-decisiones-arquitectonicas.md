# Decisiones arquitectónicas (ADR)

Cada ADR (registro de decisión arquitectónica) documenta el contexto, la decisión, las alternativas y las consecuencias.

## Resumen

| ID | Decisión | Driver | Estado |
|---|---|---|---|
| ADR-001 | Monolito modular | DA04, DA06 | Aceptada |
| ADR-002 | Clean Architecture dentro de cada módulo | DA06 | Aceptada |
| ADR-003 | Fachadas y eventos con bandeja de salida | DA02, DA06 | Aceptada |
| ADR-004 | PostgreSQL con PostGIS y un esquema por módulo | DA06 | Aceptada |
| ADR-005 | Dos réplicas de la API repartidas en los dos servidores con balanceador Caddy | DA01, DA07 | Aceptada |
| ADR-006 | Caché en memoria con invalidación entre réplicas | DA01 | Aceptada |
| ADR-007 | Seguridad: JWT RS256, Argon2id y HTTPS con Caddy | DA03 | Aceptada |
| ADR-008 | PWA con React y canal WebSocket | DA08 | Aceptada |
| ADR-009 | Medios en Cloudflare R2 con URL firmadas | DA01, DA04 | Aceptada |
| ADR-010 | Docker Compose en cada servidor, CI/CD con GitHub Actions y respaldos | DA04, DA05, DA07 | Aceptada |
| ADR-011 | Desarrollo guiado por especificaciones (SDD) | DA05, DA06 | Aceptada |
| ADR-012 | Pruebas de arquitectura, integración, seguridad y carga en el pipeline | DA05, DA06 | Aceptada |
| ADR-013 | Inteligencia artificial en versiones posteriores | — | Aceptada |

## ADR-001. Monolito modular
- **Driver:** DA04, DA06
- **Contexto:** El proyecto debe ser mantenible por una persona y ajustarse al presupuesto de recursos del diseño, estimado inicialmente en 2 OCPU (supuesto Oracle no confirmado); los cambios no deben propagarse entre funciones. La topología B3 activa se documenta por separado.
- **Decisión:** Una sola aplicación desplegable organizada en seis módulos de negocio (Identidad, Perfiles, Publicaciones, Mensajería, Alertas y Notificaciones) más un núcleo compartido. Cada módulo es dueño de su esquema y solo se usa mediante su fachada.
- **Alternativas descartadas:** Microservicios (costo operativo y de recursos no justificado); monolito sin módulos (sin fronteras para evolucionar).
- **Consecuencias:** + operación simple, transacciones locales y menos recursos; − se escala por clonación de la API y no por función. Las fronteras se verifican con pruebas de arquitectura.

## ADR-002. Clean Architecture dentro de cada módulo
- **Driver:** DA06
- **Contexto:** El negocio no debe depender de PostgreSQL, Redis, el servicio push ni del framework web.
- **Decisión:** Cuatro capas por módulo (dominio, aplicación, presentación e infraestructura) con las dependencias hacia el dominio.
- **Alternativas descartadas:** Capas simples sin reglas de dependencia; arquitectura hexagonal (equivalente; se prefirió por los casos de uso explícitos).
- **Consecuencias:** + pruebas del dominio sin infraestructura y cambio de proveedor sin tocar el negocio; − más carpetas e interfaces.

## ADR-003. Fachadas y eventos con bandeja de salida
- **Driver:** DA02, DA06
- **Contexto:** Una alerta masiva no puede frenar la respuesta ni perder eventos.
- **Decisión:** Lo que necesita respuesta inmediata usa la fachada del módulo; lo que puede ocurrir después se publica como evento en la misma transacción que el cambio (bandeja de salida). Un despachador lo entrega al menos una vez y los consumidores son idempotentes.
- **Alternativas descartadas:** Bus externo en memoria (puede perder eventos); llamadas directas entre módulos (acoplamiento y bloqueo).
- **Consecuencias:** + no se pierden eventos y la API responde de inmediato; − efectos asíncronos con latencia de segundos.

## ADR-004. PostgreSQL con PostGIS y un esquema por módulo
- **Driver:** DA06
- **Contexto:** Se necesitan transacciones y consultas por radio con pocos recursos.
- **Decisión:** Una base PostgreSQL con extensión PostGIS y un esquema por módulo; ninguna consulta cruza esquemas.
- **Alternativas descartadas:** Una base por módulo (consume demasiada memoria); tablas compartidas (acoplamiento).
- **Consecuencias:** + integridad y consultas geográficas eficientes; − las uniones entre módulos se resuelven por fachada.

## ADR-005. Dos réplicas de la API repartidas en los dos servidores con balanceador Caddy
- **Driver:** DA01, DA07
- **Contexto:** Un solo núcleo no alcanza para 1000 usuarios y una caída no debe dejar el servicio sin respuesta.
- **Decisión:** La API sin estado se ejecuta como réplica A (servidor 1) y réplica B (servidor 2). Caddy en el servidor 1 balancea con `least_conn` y comprueba `/health/ready`. PostgreSQL vive en el servidor 2 y el worker en el 1.
- **Alternativas descartadas:** Una sola instancia (insuficiente); balanceador gestionado de Oracle (10 Mbps, limita la carga); réplica de la base de datos (no hay CPU ni memoria para sostenerla).
- **Consecuencias:** + duplica la capacidad de cómputo y tolera la caída de una réplica; − Caddy y PostgreSQL siguen siendo puntos únicos y el respaldo nocturno fija la pérdida máxima en 24 horas.

## ADR-006. Caché en memoria con invalidación entre réplicas
- **Driver:** DA01
- **Contexto:** Las lecturas del feed repetidas consumen CPU de los pocos núcleos.
- **Decisión:** Caché del feed en la memoria de cada réplica con vencimiento de 30 s; al publicar, la réplica emite `NOTIFY` y todas invalidan. No se añade Redis.
- **Alternativas descartadas:** Redis (otro componente que consume memoria y CPU sin necesidad demostrada).
- **Consecuencias:** + menos consultas y ningún componente nuevo; − cada réplica tiene su copia. Si las mediciones lo exigen, se evalúa Redis.

## ADR-007. Seguridad: JWT RS256, Argon2id y HTTPS con Caddy
- **Driver:** DA03
- **Contexto:** Hay datos personales, ubicación y comunicaciones por Internet.
- **Decisión:** JWT RS256 de 15 minutos con renovación rotada, contraseñas con Argon2id, HTTPS automático con Caddy, autorización por propiedad y límite de tasa.
- **Alternativas descartadas:** Sesiones en el servidor (no escalan entre réplicas); autenticar en cada módulo (duplicación).
- **Consecuencias:** + API sin estado y seguridad en un punto; − gestión de claves y rotación de tokens.

## ADR-008. PWA con React y canal WebSocket
- **Driver:** DA08
- **Contexto:** Se necesita una interfaz instalable sin tiendas de aplicaciones.
- **Decisión:** PWA con React; la mensajería usa WebSocket y el reparto entre réplicas se hace con `LISTEN/NOTIFY`.
- **Alternativas descartadas:** Aplicaciones nativas (fuera del alcance de una persona).
- **Consecuencias:** + un solo código y distribución por enlace; − las notificaciones en iPhone exigen la PWA instalada.

## ADR-009. Medios en Cloudflare R2 con URL firmadas
- **Driver:** DA01, DA04
- **Contexto:** Servir fotos y videos desde la API consumiría CPU y ancho de banda limitados.
- **Decisión:** El navegador sube y descarga medios directamente de R2 con URL firmadas que emite la API.
- **Alternativas descartadas:** Servir los medios desde los servidores propios.
- **Consecuencias:** + la API no transporta archivos; − tope de 10 GB gratuitos al mes, que se cuida con compresión y límites.

## ADR-010. Docker Compose en cada servidor, CI/CD con GitHub Actions y respaldos
- **Driver:** DA04, DA05, DA07
- **Contexto:** Hay que desplegar sin pasos manuales, volver atrás si algo falla y recuperarse de una pérdida.
- **Decisión:** Una imagen para Arm; un archivo de Docker Compose por servidor; pipeline que verifica, construye, despliega y prueba; `pg_dump` nocturno hacia Oracle Object Storage.
- **Alternativas descartadas:** Kubernetes o plataformas gestionadas (exceden los recursos y a una persona).
- **Consecuencias:** + despliegues repetibles y reversibles; − sin orquestador el escalado adicional es manual.

## ADR-011. Desarrollo guiado por especificaciones (SDD)
- **Driver:** DA05, DA06
- **Contexto:** Hay que mantener la coherencia entre historias, diseño, código y pruebas con una sola persona.
- **Decisión:** Constitución, especificación por módulo (historias y criterios), plan técnico, tareas y verificación con pruebas derivadas de los criterios.
- **Alternativas descartadas:** Documentar después de programar.
- **Consecuencias:** + trazabilidad de la historia a la prueba; − exige mantener las especificaciones actualizadas.

## ADR-012. Pruebas de arquitectura, integración, seguridad y carga en el pipeline
- **Driver:** DA05, DA06
- **Contexto:** Las reglas de arquitectura y la capacidad deben verificarse, no suponerse.
- **Decisión:** Pruebas unitarias, de casos de uso, de arquitectura (reglas R2, R3, R4 y R6), de integración, de seguridad y de carga con k6 (1000 usuarios).
- **Alternativas descartadas:** Verificación manual.
- **Consecuencias:** + las violaciones se detectan al integrar; − el pipeline es más largo.

## ADR-013. Inteligencia artificial en versiones posteriores
- **Driver:** —
- **Contexto:** El producto mínimo debe entregarse con los recursos disponibles.
- **Decisión:** La IA queda fuera del MVP; se preparan los puntos de extensión (puertos y eventos de fotos) sin implementarlos.
- **Alternativas descartadas:** Incluirla en la versión 1.0.
- **Consecuencias:** + alcance realista; − las funciones de IA llegan en la versión 2.0.
