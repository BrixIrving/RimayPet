# Diseño interno de módulos

La arquitectura define **qué módulos existen y cómo se relacionan**; el diseño de software define **cómo se construye cada uno por dentro**. Todos los módulos repiten la misma estructura de Clean Architecture. Este documento desarrolla en detalle el módulo **Alertas** (el más exigente) y resume los demás. El código ejecutable está en `tecnologia/boilerplate-clean-architecture`.

## Estructura de un módulo

```text
modulos/<modulo>/
├── dominio/           entidades, objetos de valor, reglas y errores
├── aplicacion/        casos de uso y puertos
├── presentacion/      controladores REST y WebSocket
├── infraestructura/   adaptadores (repositorios, servicios externos, otros módulos)
└── index.ts           fachada pública
```

![Paquetes del módulo Alertas](../../../img/paquetes-modulo-alertas.png)

## Módulo Alertas

### Reglas del dominio

| Regla | Dónde vive |
|---|---|
| La ubicación tiene latitud entre -90 y 90 y longitud entre -180 y 180 | `Ubicacion` |
| El radio de búsqueda va de 0,5 a 20 km (5 km por defecto) | `RadioBusqueda` |
| Un reporte nace en estado `perdida` y solo puede pasar a `avistada` o `encontrada` | `ReporteMascotaPerdida` |
| Un reporte `encontrada` no cambia más y no vuelve a `perdida` | `ReporteMascotaPerdida` |
| Solo el propietario de la mascota puede reportarla o actualizar el reporte | Casos de uso de Aplicación |

### Casos de uso y puertos

| Elemento | Responsabilidad |
|---|---|
| `ReportarMascotaPerdida` (HU04) | Verifica que la mascota es del usuario, crea el reporte con la fábrica, lo guarda y publica el evento en la misma transacción |
| `ActualizarEstadoReporte` (HU17) | Cambia el estado (solo el propietario) y publica `EstadoReporteCambiado` |
| `ConsultarEstado` (HU18) | Consulta pública del estado de un reporte |
| `RepositorioReportes` (puerto) | `guardar(reporte, tx)` y `buscarPorId(id)` |
| `ConsultaMascotas` (puerto) | `obtenerMascota(id)`, implementado con la fachada de Perfiles |
| `UnidadDeTrabajo` (puerto compartido) | Confirma juntos el cambio y los eventos |

![Clases del módulo Alertas](../../../img/clases-modulo-alertas.png)

### Flujo: reportar una mascota perdida

La respuesta al usuario termina en el paso 8; el aviso a la comunidad ocurre después, fuera de la respuesta.

![Secuencia de reportar una mascota perdida](../../../img/secuencia-reportar-alerta.png)

### Contrato de la API

| Método y ruta | Acceso | Respuesta |
|---|---|---|
| `POST /api/v1/alerts` | JWT | 201 `{id, estado}`; 403 si la mascota no es del usuario; 422 si los datos no son válidos |
| `PATCH /api/v1/alerts/{id}/status` | JWT (propietario) | 200; 403; 404; 422 |
| `GET /api/v1/alerts/{id}/status` | Público | 200; 404 |

Los errores siguen el formato de problemas HTTP (RFC 9457).

### Eventos

| Evento | Datos | Consumidor |
|---|---|---|
| `MascotaPerdidaReportada` | idReporte, idPropietario, nombreMascota, latitud, longitud, radioKm | Notificaciones |
| `EstadoReporteCambiado` | idReporte, estado | Notificaciones (versión 1.1) |
| `AvistamientoRegistrado` | idReporte, idPropietario | Notificaciones (HU16, siguiente sprint) |

### Datos

Esquema `alertas`: tabla `reportes` con columna geográfica de PostGIS, índice espacial y restricción de radio de 0,5 a 20 km.

## Resumen de los demás módulos

| Módulo | Entidades | Casos de uso principales | Puertos | Estado |
|---|---|---|---|---|
| Perfiles | Propietario, Mascota, RadioAlerta | CrearPropietario, RegistrarMascota, FijarUbicacionYRadio | RepositorioPerfiles (incluye `propietariosCercanos`) | Implementado en el corte vertical |
| Notificaciones | Notificación, Destinatario | ProcesarMascotaPerdidaReportada (idempotente) | ServicioPush, Destinatarios, RegistroProcesados | Implementado en el corte vertical |
| Identidad | Usuario, Credencial, TokenDeRenovación | Registrar, IniciarSesión, RenovarToken, Suspender | RepositorioUsuarios, EmisorToken, Hasheador | Estructura lista |
| Publicaciones | Publicación, Seguimiento, Medio | PublicarContenido, SeguirMascota, ObtenerFeed | RepositorioPublicaciones, AlmacenMedios, CachéFeed | Estructura lista |
| Mensajería | Conversación, Mensaje | IniciarConversación, EnviarMensaje, ListarMensajes | RepositorioMensajes, RegistroConexiones | Estructura lista |

## Dónde está el código

| Elemento | Archivo |
|---|---|
| Fábrica y reglas del reporte | `tecnologia/boilerplate-clean-architecture/src/modulos/alertas/dominio/reporte.ts` |
| Casos de uso de Alertas | `tecnologia/boilerplate-clean-architecture/src/modulos/alertas/aplicacion/casos-de-uso.ts` |
| Fachada de Perfiles | `tecnologia/boilerplate-clean-architecture/src/modulos/perfiles/index.ts` |
| Bandeja de salida y despachador | `tecnologia/boilerplate-clean-architecture/src/compartido/eventos/` |
| Consumidor idempotente | `tecnologia/boilerplate-clean-architecture/src/modulos/notificaciones/aplicacion/casos-de-uso.ts` |
| Raíz de composición | `tecnologia/boilerplate-clean-architecture/src/composicion.ts` |
