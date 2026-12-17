# Escenarios de atributos de calidad de RimayPet

Cada escenario tiene seis partes: fuente del estímulo, estímulo, artefacto, entorno, respuesta y medida. Las medidas marcadas como **propuesta por validar** deben confirmarse con pruebas de carga y de fallo sobre el entorno acordado. Los escenarios Oracle son objetivos del diseño inicial y no describen el despliegue B3 activo; recursos y cuotas reales quedan **[COMPLETAR]**.

## EQ-01. Escalabilidad: 1000 usuarios concurrentes

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Escalabilidad (AC01) |
| **Fuente** | Usuarios de la comunidad conectados |
| **Estímulo** | 1000 usuarios virtuales concurrentes con actividad normal (una acción cada 10 s, unas 100 solicitudes por segundo y picos de 300). |
| **Artefacto** | Las dos réplicas de la API, el balanceador y la caché. |
| **Entorno** | Operación normal sobre los dos servidores gratuitos, con datos representativos. |
| **Respuesta esperada** | El sistema atiende las solicitudes sin rechazarlas y reparte la carga entre las réplicas. |
| **Medida** | **Propuesta por validar:** 95 % de las respuestas en 2 s o menos, menos del 1 % de errores y CPU de cada réplica bajo el 80 %. El perfil intenso (una acción cada 5 s) se declara como límite conocido. |
| **Verificación** | Prueba de carga con k6 desde fuera de los servidores y registro del uso de CPU y memoria por contenedor. |
| **Estado** | Pendiente de medir en la infraestructura de despliegue; el supuesto de 3 ms de CPU por solicitud debe confirmarse con el corte vertical. |

## EQ-02. Escalabilidad: caché del feed

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Escalabilidad (AC01) |
| **Fuente** | Usuarios que consultan el feed |
| **Estímulo** | Lecturas repetidas del feed (alrededor del 70 % de las solicitudes). |
| **Artefacto** | Caché en memoria de cada réplica y consultas a PostgreSQL. |
| **Entorno** | Carga normal de 1000 usuarios. |
| **Respuesta esperada** | Las lecturas repetidas se sirven desde la caché y la base de datos recibe menos consultas. |
| **Medida** | **Propuesta por validar:** Acierto de caché de 70 % o más en lecturas del feed; consultas a la base de datos por debajo de 150 por segundo en el pico normal. |
| **Verificación** | Contadores de aciertos y fallos de la caché y registros de consultas durante la prueba de carga. |
| **Estado** | Caché e instrumentación implementadas y probadas; el objetivo de acierto de 70 % y consultas bajo 150/s sigue pendiente de medir con k6 en carga normal desde otra máquina. |

## EQ-03. Escalabilidad: reparto entre réplicas

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Escalabilidad (AC01) |
| **Fuente** | Balanceador y usuarios conectados por WebSocket |
| **Estímulo** | Mensajes y conexiones repartidos entre la réplica A y la réplica B. |
| **Artefacto** | Caddy (política `least_conn`) y el canal `NOTIFY` de PostgreSQL. |
| **Entorno** | Dos réplicas activas. |
| **Respuesta esperada** | Ninguna réplica concentra más del 60 % de las solicitudes y un mensaje enviado desde una réplica llega a un usuario conectado a la otra. |
| **Medida** | **Propuesta por validar:** Reparto máximo de 60/40 entre réplicas y entrega entre réplicas en 2 s o menos. |
| **Verificación** | Prueba de carga con usuarios virtuales y mensajería entre dos conexiones en réplicas distintas. |
| **Estado** | Pendiente de implementar el canal WebSocket (siguiente sprint). |

## EQ-04. Disponibilidad: caída de una réplica

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Disponibilidad (AC02) |
| **Fuente** | Falla de un contenedor o de un servidor de aplicación |
| **Estímulo** | Una réplica de la API deja de responder. |
| **Artefacto** | Balanceador Caddy y réplica restante. |
| **Entorno** | Operación normal con carga. |
| **Respuesta esperada** | El balanceador deja de enviar solicitudes a la réplica caída y el servicio continúa con la otra; al recuperarse, la réplica vuelve a recibir tráfico. |
| **Medida** | **Propuesta por validar:** Exclusión de la réplica en 30 s o menos, sin errores persistentes y recuperación automática del contenedor en 60 s o menos. |
| **Verificación** | Prueba de fallo con `docker kill` durante una prueba de carga y revisión de las comprobaciones de salud. |
| **Estado** | Pendiente de desplegar las dos réplicas. |

## EQ-05. Disponibilidad: caída del worker o del servicio push

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Disponibilidad (AC02) |
| **Fuente** | Falla del worker o del servicio de notificaciones |
| **Estímulo** | El worker se detiene o el servicio push responde con errores mientras se reporta una mascota perdida. |
| **Artefacto** | API, bandeja de salida y worker. |
| **Entorno** | Operación normal. |
| **Respuesta esperada** | La API responde al usuario; los eventos esperan en la bandeja y se entregan al recuperarse el worker, con reintentos. |
| **Medida** | **Propuesta por validar:** Respuesta al reportante en 1 s o menos (percentil 95), 0 eventos perdidos y hasta 5 reintentos antes de marcar el evento como fallido. |
| **Verificación** | Pruebas automáticas del despachador y prueba de fallo con el servicio push simulado (ya incluidas en el corte vertical). |
| **Estado** | Reintentos, recuperación del worker y exclusión entre workers verificados con PostgreSQL; el umbral de respuesta p95 ≤ 1 s sigue pendiente de la prueba k6 en despliegue. |

## EQ-06. Disponibilidad: recuperación ante pérdida de datos

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Disponibilidad (AC02) |
| **Fuente** | Pérdida del servidor de datos o corrupción de la base |
| **Estímulo** | El servidor 2 deja de estar disponible de forma permanente. |
| **Artefacto** | Respaldo nocturno en Oracle Object Storage y guía de restauración. |
| **Entorno** | Producción. |
| **Respuesta esperada** | La base de datos se restaura desde el último respaldo y el sistema vuelve a operar. |
| **Medida** | **Propuesta por validar:** Pérdida máxima de 24 horas de datos y servicio restablecido en 60 minutos o menos. |
| **Verificación** | Simulacro de restauración mensual en un entorno de prueba. |
| **Estado** | Pendiente de configurar los respaldos. |

## EQ-07. Seguridad: acceso sin autenticación

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Seguridad (AC03) |
| **Fuente** | Usuario sin sesión o con token inválido o vencido |
| **Estímulo** | Intenta acceder a una función protegida o abrir el canal WebSocket. |
| **Artefacto** | Filtro de autenticación de la API. |
| **Entorno** | Operación normal, comunicación por HTTPS. |
| **Respuesta esperada** | El sistema rechaza la solicitud, no ejecuta el cambio y no expone información. |
| **Medida** | **Propuesta por validar:** Rechazo del 100 % de los intentos con código 401, incluida la conexión WebSocket. |
| **Verificación** | Pruebas automáticas con token válido, vencido y ausente (Newman). |
| **Estado** | Pendiente de implementar el filtro JWT; la prueba de la API ya rechaza solicitudes sin identidad. |

## EQ-08. Seguridad: acceso a datos de otro usuario

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Seguridad (AC03) |
| **Fuente** | Usuario autenticado que intenta modificar recursos ajenos |
| **Estímulo** | Intenta reportar la mascota de otro o actualizar un reporte que no es suyo. |
| **Artefacto** | Casos de uso de Alertas y Perfiles. |
| **Entorno** | Operación normal. |
| **Respuesta esperada** | El sistema rechaza la operación y no publica ningún evento. |
| **Medida** | **Propuesta por validar:** 0 accesos indebidos en la batería de pruebas de autorización (respuestas 403). |
| **Verificación** | Pruebas automáticas de casos de uso (ya incluidas en el corte vertical). |
| **Estado** | Verificado en Alertas; se replica en los demás módulos a medida que se implementan. |

## EQ-09. Desplegabilidad: despliegue y regreso a la versión anterior

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Desplegabilidad (AC04) |
| **Fuente** | Desarrollador que aprueba un cambio |
| **Estímulo** | Se integra un cambio en la rama principal. |
| **Artefacto** | Pipeline de GitHub Actions e imagen única para Arm. |
| **Entorno** | Servidores en operación. |
| **Respuesta esperada** | El pipeline verifica, construye, despliega y prueba; si la prueba de humo falla, regresa a la versión anterior. |
| **Medida** | **Propuesta por validar:** Despliegue automático en 10 min o menos y regreso a la versión anterior en 5 min o menos. |
| **Verificación** | Ejecución del pipeline y simulación de una versión defectuosa. |
| **Estado** | Pendiente de crear el repositorio remoto y los servidores. |

## EQ-10. Desplegabilidad: reconstrucción del entorno

| Elemento | Descripción |
|---|---|
| **Atributo de calidad** | Desplegabilidad (AC04) |
| **Fuente** | Equipo de desarrollo |
| **Estímulo** | Hay que reconstruir los dos servidores desde cero. |
| **Artefacto** | Archivos de Docker Compose, migraciones y guía de operación. |
| **Entorno** | Servidores nuevos. |
| **Respuesta esperada** | El sistema queda operativo usando solo el repositorio y los secretos. |
| **Medida** | **Propuesta por validar:** Sistema operativo en 60 minutos o menos. |
| **Verificación** | Simulacro de reconstrucción en servidores de prueba. |
| **Estado** | Pendiente de definir los archivos de despliegue. |

## Resumen de escenarios

| Código | Atributo | Qué se busca comprobar |
|---|---|---|
| EQ-01 | Escalabilidad | Que el sistema atienda 1000 usuarios concurrentes dentro de los tiempos definidos |
| EQ-02 | Escalabilidad | Que la caché reduzca las consultas a la base de datos |
| EQ-03 | Escalabilidad | Que la carga y los mensajes se repartan entre las réplicas |
| EQ-04 | Disponibilidad | Que la caída de una réplica no interrumpa el servicio |
| EQ-05 | Disponibilidad | Que la caída del worker o del push no pierda alertas |
| EQ-06 | Disponibilidad | Que los datos puedan restaurarse tras una pérdida |
| EQ-07 | Seguridad | Que nada protegido se ejecute sin autenticación |
| EQ-08 | Seguridad | Que nadie acceda a datos de otro usuario |
| EQ-09 | Desplegabilidad | Que cada cambio se despliegue solo y pueda revertirse |
| EQ-10 | Desplegabilidad | Que el entorno pueda reconstruirse desde cero |
