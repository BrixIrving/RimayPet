# Historias de usuario

Formato: **Como** [actor], **quiero** [acción], **para** [beneficio].

Son **25 historias de usuario** agrupadas en **6 épicas**. La prioridad sigue el método MoSCoW: **Debe** (indispensable para el producto mínimo), **Debería** (importante, pero el producto funciona sin ella) y **Podría** (deseable si hay tiempo). La **versión** indica cuándo se entrega: la 1.0 es el producto mínimo.

## Resumen por épica

| Épica | Historias | Debe | Debería | Podría |
|---|---|---|---|---|
| Cuenta y perfiles | 5 (HU01, HU07, HU08, HU09, HU15) | 3 | 2 | 0 |
| Publicaciones y comunidad | 5 (HU02, HU10, HU11, HU12, HU21) | 3 | 1 | 1 |
| Mensajería y notificaciones | 3 (HU03, HU13, HU14) | 1 | 2 | 0 |
| Mascotas perdidas | 5 (HU04, HU05, HU16, HU17, HU18) | 4 | 1 | 0 |
| Descubrimiento | 2 (HU19, HU20) | 0 | 0 | 2 |
| Moderación y auditoría | 5 (HU22, HU06, HU23, HU24, HU25) | 0 | 4 | 1 |
| **Total** | **25** | **11** | **10** | **4** |

## Épica: Cuenta y perfiles

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU01** | Como dueño de mascota, quiero crear el perfil de una o más de mis mascotas, para presentarlas a la comunidad. | Debe | 1.0 | RF01 | Un usuario autenticado registra nombre, especie, raza y edad; el perfil queda en su cuenta y puede crear más de uno. |
| **HU07** | Como dueño de mascota, quiero registrarme e iniciar sesión de forma segura, para acceder a mi cuenta y proteger mis datos. | Debe | 1.0 | RF09 | Con credenciales válidas recibe un token de acceso de 15 minutos; con credenciales inválidas recibe un error que no revela cuál dato falló. |
| **HU08** | Como dueño de mascota, quiero configurar la privacidad del perfil (público, solo seguidores o privado), para decidir quién ve mi contenido. | Debería | 1.1 | RF01 | Si elige «solo seguidores», quien no sigue a la mascota no ve sus publicaciones. |
| **HU09** | Como dueño de mascota, quiero verificar el perfil de mi mascota con su carnet de vacunación, para generar confianza en la comunidad. | Debería | 1.1 | RF01 | Al subir el carnet, el perfil queda «en revisión» y muestra la insignia solo tras la validación manual de un moderador. |
| **HU15** | Como dueño de mascota, quiero indicar mi ubicación aproximada y el radio de alerta que prefiero, para recibir solo los avisos de mi zona. | Debe | 1.0 | RF06 | Al guardar ubicación aproximada y radio (de 0,5 a 20 km), solo recibe alertas dentro de ese radio. |

## Épica: Publicaciones y comunidad

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU02** | Como dueño de mascota, quiero publicar fotos y videos de mi mascota, para compartir su día a día. | Debe | 1.0 | RF02 | La publicación aparece en el feed de quienes siguen a la mascota; se rechazan archivos de tipo o tamaño no permitido. |
| **HU10** | Como dueño de mascota, quiero seguir a otras mascotas, para ver sus publicaciones en mi feed. | Debe | 1.0 | RF03 | Al seguir una mascota, sus publicaciones aparecen en el feed; puede dejar de seguirla. |
| **HU11** | Como dueño de mascota, quiero ver un feed cronológico con desplazamiento infinito, para ponerme al día sin recargar la página. | Debe | 1.0 | RF03 | El feed muestra las publicaciones en orden cronológico y carga más al desplazarse, sin duplicados. |
| **HU12** | Como dueño de mascota, quiero reaccionar y comentar las publicaciones, para interactuar con la comunidad. | Debería | 1.1 | RF10 | La reacción y el comentario se reflejan para los usuarios conectados en tiempo casi real. |
| **HU21** | Como dueño de mascota, quiero crear grupos temáticos (por raza, ciudad o actividad) y unirme a ellos, para conversar con personas de intereses comunes. | Podría | 1.2 | RF14 | Un usuario crea un grupo con nombre y tema, y otros usuarios pueden encontrarlo y unirse. |

## Épica: Mensajería y notificaciones

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU03** | Como dueño de mascota, quiero enviar mensajes directos a otro dueño, para coordinar en tiempo real algún tema relacionado con nuestras mascotas. | Debe | 1.0 | RF04 | El mensaje llega al destinatario conectado sin recargar la página y queda guardado. |
| **HU13** | Como dueño de mascota, quiero consultar el historial de mis conversaciones, para retomar acuerdos anteriores. | Debería | 1.1 | RF04 | Al abrir una conversación se ven los mensajes anteriores, paginados, del más reciente al más antiguo. |
| **HU14** | Como dueño de mascota, quiero recibir notificaciones push de mensajes, comentarios, reacciones y nuevos seguidores, para enterarme sin abrir la aplicación. | Debería | 1.1 | RF11 | Recibe las notificaciones si aceptó el permiso y deja de recibirlas si las desactiva. |

## Épica: Mascotas perdidas

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU04** | Como dueño de mascota, quiero reportar que mi mascota se perdió, indicando su última ubicación, para que la comunidad cercana me ayude a encontrarla. | Debe | 1.0 | RF05, RF06 | Al reportar, el sistema responde de inmediato (1 s o menos, percentil 95) y la alerta se distribuye de forma asíncrona. |
| **HU05** | Como dueño de mascota, quiero recibir una alerta cuando se reporte una mascota perdida cerca de mí, para ayudar a reunirla con su dueño. | Debe | 1.0 | RF06 | Recibe la alerta solo si está dentro del radio del reporte y tiene las alertas activadas. |
| **HU16** | Como miembro de la comunidad, quiero reportar un avistamiento de una mascota perdida, para avisar directamente a su dueño. | Debe | 1.0 | RF05 | El avistamiento queda registrado y el dueño recibe una notificación con la ubicación aproximada. |
| **HU17** | Como dueño de mascota, quiero actualizar el estado de mi reporte (perdida, avistada o encontrada), para dejar de alertar cuando la encuentre. | Debe | 1.0 | RF05 | Al marcar «encontrada» se detienen nuevas alertas y el estado público se actualiza. |
| **HU18** | Como cualquier persona, quiero consultar el estado de una mascota perdida con un enlace público y sin iniciar sesión, para ayudar y compartirlo. | Debería | 1.1 | RF05 | El enlace muestra la mascota, su estado y la última ubicación aproximada sin pedir sesión. |

## Épica: Descubrimiento

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU19** | Como dueño de mascota, quiero buscar mascotas y dueños por nombre, raza, especie y ubicación, para conectar con otros. | Podría | 1.2 | RF12 | La búsqueda devuelve resultados que coinciden con los filtros y respeta la privacidad de los perfiles. |
| **HU20** | Como dueño de mascota, quiero recibir sugerencias de cuentas por raza y cercanía, para ampliar mi comunidad. | Podría | 1.2 | RF13 | Se muestran hasta 10 sugerencias de la misma raza o cercanas, sin repetir cuentas ya seguidas. |

## Épica: Moderación y auditoría

| ID | Historia de usuario | Prioridad | Versión | RF | Criterio de aceptación principal |
|---|---|---|---|---|---|
| **HU22** | Como dueño de mascota, quiero reportar contenido inapropiado o perfiles falsos, para mantener un espacio seguro. | Debería | 1.1 | RF07 | El reporte llega a la cola del moderador con su motivo. |
| **HU06** | Como moderador, quiero revisar el contenido reportado por la comunidad, para mantener un espacio seguro. | Debería | 1.1 | RF07 | El moderador ve el contenido reportado y puede descartarlo o eliminarlo; la decisión queda registrada. |
| **HU23** | Como moderador, quiero suspender temporalmente una cuenta que incumpla las normas, para frenar el abuso. | Debería | 1.1 | RF07 | La cuenta suspendida no puede iniciar sesión mientras dure la suspensión y sus tokens se revocan. |
| **HU24** | Como moderador, quiero consultar reportes de actividad (usuarios activos, publicaciones por día y alertas resueltas), para evaluar la salud de la plataforma. | Podría | 1.2 | RF08 | Se obtienen usuarios activos, publicaciones por día y alertas resueltas de un rango de fechas. |
| **HU25** | Como moderador, quiero que mis acciones queden registradas en una bitácora, para garantizar la auditoría. | Debería | 1.1 | RF15 | Cada acción de moderación y acceso administrativo guarda quién, qué y cuándo, y no puede editarse. |

## Versiones del producto

| Versión | Contenido | Historias |
|---|---|---|
| 1.0 | Producto mínimo: cuenta, perfiles, publicaciones y feed, mensajes directos y el ciclo completo de la mascota perdida | HU01, HU07, HU15, HU02, HU10, HU11, HU03, HU04, HU05, HU16, HU17 |
| 1.1 | Comunidad y confianza: privacidad, verificación, reacciones y comentarios, historial, notificaciones push, estado público y moderación con bitácora | HU08, HU09, HU12, HU13, HU14, HU18, HU22, HU06, HU23, HU25 |
| 1.2 | Descubrimiento: búsqueda, sugerencias, grupos y reportes de actividad | HU21, HU19, HU20, HU24 |
| 2.0 y posteriores | Funciones de inteligencia artificial sobre puntos de extensión ya previstos | Por definir |

## Historias del primer sprint

El primer sprint entrega la documentación completa y un corte vertical ejecutable en `tecnologia/boilerplate-clean-architecture`:

| Historia | Estado en el corte vertical |
|---|---|
| HU01 Crear perfiles de mascotas | Implementada (registro de mascota en Perfiles) |
| HU15 Ubicación y radio de alerta | Implementada |
| HU04 Reportar mascota perdida | Implementada, con evento en la bandeja de salida |
| HU05 Recibir alertas | Implementada: envío a los usuarios dentro del radio efectivo |
| HU17 Actualizar estado | Implementada |
| HU16 Reportar avistamiento | Pendiente del siguiente sprint |
| Demás historias del MVP (HU02, HU03, HU07, HU10, HU11) | Especificadas; se implementan en los siguientes sprints |
