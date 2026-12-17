# Especificación: experiencia social y cuenta

Interfaz móvil primero para la comunidad RimayPet, con perfiles de dueños, mascotas, publicaciones, seguimiento y mensajes directos. La identidad y el contenido pertenecen a los módulos existentes; la mensajería tiene su propio módulo y esquema.

## Criterios de aceptación

| ID | Criterio |
|---|---|
| CA-SOC-01 | El dueño autenticado puede consultar y actualizar nombre visible, avatar y ubicación/radio propios; no puede leer ni modificar el perfil de otro dueño. |
| CA-SOC-02 | El dueño puede cambiar correo y contraseña tras confirmar la contraseña actual; el correo debe ser único y el cambio de contraseña revoca los tokens de renovación existentes. |
| CA-SOC-03 | Explorar lista mascotas de otros dueños con nombre y avatar públicos, sin exponer ubicación privada; seguir/dejar de seguir persiste y es idempotente. |
| CA-SOC-04 | El inicio lista publicaciones recientes de mascotas seguidas con cursor, muestra su autor y mascota, y permite publicar texto o una imagen en el perfil de una mascota propia. |
| CA-SOC-05 | Mensajería permite iniciar conversaciones directas entre dueños, consultar el historial solo a participantes y enviar mensajes de texto que quedan persistidos. |
| CA-SOC-06 | Un mensaje nuevo se entrega por WebSocket a las sesiones conectadas del destinatario; el cliente vuelve a conectar y refresca el historial si la conexión se interrumpe. |
| CA-SOC-07 | La navegación de cuenta muestra nombre/avatar/correo y ofrece perfil y cierre de sesión; el diseño se adapta a móvil con controles accesibles y objetivos táctiles de al menos 44 px. |
| CA-SOC-08 | Edición de perfil, cambio de correo y contraseña muestran estados de carga, errores comprensibles y confirmación; al cambiar contraseña se solicita iniciar sesión nuevamente. |
| CA-SOC-09 | Si una cuenta autenticada aún no tiene perfil de propietario, consultarlo lo inicializa idempotentemente con el correo; la entrega tardía del evento de registro no sobrescribe cambios del usuario. |
| CA-SOC-10 | El resumen del perfil muestra el nombre visible y el correo en líneas separadas, con jerarquía visual clara también en móvil. |
| CA-SOC-11 | El menú de cuenta muestra un chevrón consistente que indica si está abierto o cerrado, sin depender de un glifo de fuente. |

## Reglas de seguridad y datos

- Los cambios de correo y contraseña requieren la contraseña actual. El correo cambia inmediatamente porque no hay proveedor de verificación por correo configurado.
- La contraseña nueva tiene al menos 10 caracteres; nunca se registra ni se devuelve.
- La foto usa las URLs firmadas existentes, solo para JPG, PNG o WebP de hasta 5 MB en la interfaz.
- Las coordenadas solo se consultan en el perfil propio y se guardan redondeadas por la regla existente de Perfiles.
- Las conversaciones solo se crean con una cuenta existente y solo sus participantes acceden a mensajes.
- El token de acceso para WebSocket se envía en el primer mensaje de autenticación, no en la URL.

## Implementación

- [x] T-SOC-01 Perfil, cuenta y edición segura de datos.
- [x] T-SOC-02 Inicio social, publicaciones, carga de imagen, exploración y seguimientos.
- [x] T-SOC-03 Conversaciones persistentes y canal WebSocket autenticado.
- [x] T-SOC-04 Navegación móvil/desktop, accesibilidad y estados vacíos/errores.
- [x] T-SOC-05 Pruebas automáticas con trazabilidad a los criterios y actualización de OpenAPI/despliegue.
- [x] T-SOC-06 Recuperación idempotente de perfiles ausentes para cuentas existentes o eventos de registro pendientes.
- [x] T-SOC-07 Separar visualmente el nombre y el correo en el resumen de perfil.
- [x] T-SOC-08 Mejorar la separación del correo y reemplazar el glifo del menú por un chevrón de estado.
