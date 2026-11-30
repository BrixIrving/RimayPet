# Requisitos funcionales

Son **15 requisitos funcionales** que cubren las 25 historias de usuario.

| ID | Requisito funcional | Historias | Módulo |
|---|---|---|---|
| **RF01** | El sistema debe permitir registrar un perfil de dueño y uno o más perfiles de mascota, con privacidad configurable y verificación opcional mediante carnet de vacunación. | HU01, HU08, HU09 | Perfiles |
| **RF02** | El sistema debe permitir publicar fotos y videos asociados a un perfil de mascota. | HU02 | Publicaciones |
| **RF03** | El sistema debe permitir seguir mascotas y mostrar un feed cronológico y paginado de sus publicaciones. | HU10, HU11 | Publicaciones |
| **RF04** | El sistema debe permitir el envío y la recepción de mensajes directos en tiempo real mediante un canal WebSocket y consultar el historial. | HU03, HU13 | Mensajería |
| **RF05** | El sistema debe permitir reportar una mascota perdida, registrar avistamientos, actualizar su estado (perdida, avistada, encontrada) y consultarlo mediante un enlace público. | HU04, HU16, HU17, HU18 | Alertas |
| **RF06** | El sistema debe distribuir una alerta geolocalizada a los usuarios dentro de un radio configurable, sin bloquear la operación que la origina; cada usuario define su ubicación aproximada y su radio. | HU04, HU05, HU15 | Alertas y Notificaciones |
| **RF07** | El sistema debe permitir reportar contenido inapropiado y a un moderador revisarlo, descartarlo o suspender cuentas. | HU06, HU22, HU23 | Moderación (versión 1.1) |
| **RF08** | El sistema debe generar reportes de actividad (usuarios activos, publicaciones por día y alertas resueltas). | HU24 | Moderación (versión 1.1) |
| **RF09** | El sistema debe registrar usuarios y autenticarlos con inicio y cierre de sesión seguros mediante JWT. | HU07 | Identidad |
| **RF10** | El sistema debe permitir reaccionar y comentar las publicaciones. | HU12 | Publicaciones |
| **RF11** | El sistema debe notificar por push los mensajes, comentarios, reacciones y seguidores nuevos. | HU14 | Notificaciones |
| **RF12** | El sistema debe permitir buscar mascotas y dueños por nombre, raza, especie y ubicación. | HU19 | Perfiles |
| **RF13** | El sistema debe sugerir cuentas para seguir según la raza de la mascota y la cercanía geográfica. | HU20 | Perfiles |
| **RF14** | El sistema debe permitir crear grupos temáticos y unirse a ellos. | HU21 | Publicaciones |
| **RF15** | El sistema debe registrar en una bitácora los accesos administrativos y las acciones de moderación. | HU25 | Moderación (versión 1.1) |

## Requisitos no funcionales

Los requisitos no funcionales se expresan como atributos de calidad (ver `04-atributos-de-calidad.md`) y como escenarios medibles (ver `08-escenarios-atributos-calidad.md`).

| ID | Requisito no funcional | Atributo |
|---|---|---|
| RNF01 | El sistema debe atender hasta 1000 usuarios concurrentes con tiempos de respuesta aceptables | Escalabilidad |
| RNF02 | El sistema debe mantenerse operativo durante la propagación de una alerta y recuperarse de forma automática ante fallos | Disponibilidad |
| RNF03 | Toda comunicación debe ir cifrada y todo acceso a datos de usuarios debe estar autenticado y autorizado | Seguridad |
| RNF04 | Cada cambio aprobado debe poder construirse, probarse y desplegarse de forma automática y reproducible, con regreso a la versión anterior | Desplegabilidad |

## Trazabilidad historias de usuario → requisitos funcionales

| Historia de usuario | Prioridad | Requisitos funcionales |
|---|---|---|
| HU01 Crear perfiles de mascotas | Debe | RF01 |
| HU07 Registrarse e iniciar sesión | Debe | RF09 |
| HU08 Configurar privacidad | Debería | RF01 |
| HU09 Verificar con carnet | Debería | RF01 |
| HU15 Ubicación y radio de alerta | Debe | RF06 |
| HU02 Publicar contenido | Debe | RF02 |
| HU10 Seguir mascotas | Debe | RF03 |
| HU11 Ver el feed | Debe | RF03 |
| HU12 Reaccionar y comentar | Debería | RF10 |
| HU21 Grupos temáticos | Podría | RF14 |
| HU03 Mensajes directos | Debe | RF04 |
| HU13 Historial de conversaciones | Debería | RF04 |
| HU14 Notificaciones push | Debería | RF11 |
| HU04 Reportar mascota perdida | Debe | RF05, RF06 |
| HU05 Recibir alertas | Debe | RF06 |
| HU16 Reportar avistamiento | Debe | RF05 |
| HU17 Actualizar estado | Debe | RF05 |
| HU18 Estado público | Debería | RF05 |
| HU19 Buscar mascotas y dueños | Podría | RF12 |
| HU20 Sugerencias de cuentas | Podría | RF13 |
| HU22 Reportar contenido | Debería | RF07 |
| HU06 Revisar contenido | Debería | RF07 |
| HU23 Suspender cuentas | Debería | RF07 |
| HU24 Reportes de actividad | Podría | RF08 |
| HU25 Bitácora de auditoría | Debería | RF15 |
