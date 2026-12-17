# Arquitectura inicial

## 1. Visión general

RimayPet es una aplicación web progresiva (PWA) con un backend de **monolito modular** organizado en seis módulos de negocio con **Clean Architecture**; la comunicación asíncrona usa una **bandeja de salida** en PostgreSQL y un worker. Este documento conserva la arquitectura inicial objetivo de Oracle, no describe el entorno activo. La demo pública usa B3 (Vercel, Render, Neon, Cloudflare R2 y GitHub Actions); los detalles observados están en [ARQUITECTURA-IMPLEMENTADA.md](../06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md).

![Monolito modular con Clean Architecture](../../img/arquitectura-monolito-modular.png)

## 2. Módulos definidos

Los módulos se delimitaron por **contexto de negocio**: cada uno agrupa los conceptos, reglas y datos que cambian por la misma razón, tiene su propio esquema de base de datos y expone una fachada pública. Ningún módulo accede a las tablas de otro.

| Módulo | Responsabilidad | Historias (MVP) | Esquema | Fachada pública | Publica |
|---|---|---|---|---|---|
| **Identidad** | Registro, inicio y cierre de sesión, emisión y rotación de tokens, roles y suspensión | HU07 | `identidad` | `verificarToken`, `obtenerUsuario`, `suspender` | UsuarioRegistrado |
| **Perfiles** | Dueños, mascotas, ubicación aproximada y radio de alerta | HU01, HU15 | `perfiles` | `obtenerMascota`, `obtenerPropietario`, `destinatariosEnRadio` | MascotaRegistrada |
| **Publicaciones** | Publicaciones, medios, seguimientos y feed | HU02, HU10, HU11 | `publicaciones` | `obtenerFeed`, `obtenerPublicacion` | PublicacionCreada |
| **Mensajería** | Conversaciones y mensajes en tiempo real | HU03 | `mensajeria` | `iniciarConversacion`, `enviarMensaje` | MensajeEnviado |
| **Alertas** | Reportes de mascota perdida, avistamientos, estado y consulta por radio | HU04, HU16, HU17 | `alertas` | `reportar`, `registrarAvistamiento`, `actualizarEstado` | MascotaPerdidaReportada, AvistamientoRegistrado, EstadoReporteCambiado |
| **Notificaciones** | Entrega de alertas y avisos (push y dentro de la aplicación) | HU05 | `notificaciones` | `registrarSuscripcion` | (ninguno) |
| *Núcleo compartido* | Bandeja de salida, unidad de trabajo, caché, autenticación, configuración y registros (sin lógica de negocio) | — | `compartido` | — | — |

Fuera del MVP: el módulo de **Moderación** (versión 1.1), que consume eventos y suspende cuentas mediante la fachada de Identidad, y las funciones de descubrimiento (versión 1.2), que amplían Perfiles y Publicaciones.

### Dependencias permitidas entre módulos

| Módulo | Puede llamar a (fachada) | Reacciona a (eventos) |
|---|---|---|
| Identidad | Ninguno | — |
| Perfiles | Identidad | UsuarioRegistrado (crea el perfil del dueño) |
| Publicaciones | Perfiles (validar mascota y propietario) | — |
| Mensajería | Perfiles (participantes) | — |
| Alertas | Perfiles (mascota y propietario) | — |
| Notificaciones | Perfiles (destinatarios en el radio) | MascotaPerdidaReportada, AvistamientoRegistrado, EstadoReporteCambiado, MensajeEnviado |

El grafo es acíclico: Identidad no depende de nadie, Perfiles depende de Identidad y el resto depende de Perfiles. Las pruebas de arquitectura lo verifican en cada integración.

## 3. Distribución objetivo en dos servidores Oracle

El diseño inicial asumió **2 OCPU y 12 GB de memoria Arm en total**, con dos instancias de 1 OCPU y 6 GB. Ese valor no ha sido confirmado en la consola y no es infraestructura activa. El límite real de Oracle queda **[COMPLETAR]**; la distribución se conserva como propuesta de diseño, no como evidencia de despliegue.

![Despliegue en dos servidores](../../img/despliegue-dos-servidores.png)

| Servidor | Contenedor | Función | CPU (peso) | Memoria (límite) |
|---|---|---|---|---|
| 1 (aplicación y entrada) | Caddy | Balanceador de carga, HTTPS y archivos estáticos de la PWA | 0,1 | 256 MB |
| 1 | API réplica A | Monolito modular con caché en memoria | 0,6 | 1,5 GB |
| 1 | Worker | Despachador de la bandeja de salida y Notificaciones | 0,2 | 512 MB |
| 2 (datos y aplicación) | PostgreSQL + PostGIS | Base de datos primaria | 0,6 | 3 GB (`shared_buffers` 1 GB) |
| 2 | API réplica B | Monolito modular con caché en memoria | 0,3 | 1,5 GB |
| 2 | Respaldo nocturno | `pg_dump` comprimido hacia Oracle Object Storage | tarea programada | — |

Por qué esta distribución:
- **Caddy y el worker van en el servidor 1** y PostgreSQL en el 2: así el servidor de datos no soporta el cifrado HTTPS ni la entrega de notificaciones.
- **Una réplica de la API en cada servidor** aprovecha el CPU de ambos y permite seguir sirviendo si una cae. Se usan **pesos de CPU relativos** (no topes duros), de modo que la CPU libre de un contenedor la aprovecha otro.
- **No se usa Redis ni réplica de la base de datos**: ambos consumirían CPU y memoria que no sobran. La caché vive en cada réplica y la pérdida máxima de datos se acota con el respaldo nocturno.
- **Los medios no pasan por los servidores**: salen de Cloudflare R2.

Configuración esencial del balanceador (Caddy):

```text
{$DOMINIO} {
  encode gzip
  handle /api/* {
    reverse_proxy servidor1-api:3000 servidor2-api:3000 {
      lb_policy least_conn
      health_uri /health/ready
      health_interval 10s
      fail_duration 30s
    }
  }
  handle /ws {
    reverse_proxy servidor1-api:3000 servidor2-api:3000 { lb_policy least_conn }
  }
  handle { root * /srv/pwa
           try_files {path} /index.html
           file_server }
}
```

Parámetros de PostgreSQL para el servidor de 6 GB compartido con la réplica B: `shared_buffers = 1GB`, `effective_cache_size = 3GB`, `work_mem = 8MB`, `max_connections = 100`; cada réplica usa un pool de 20 conexiones.

## 4. Estimación de diseño para 1000 usuarios concurrentes

Los números de esta sección son estimaciones basadas en supuestos de carga y recursos, no resultados medidos ni capacidad certificada del despliegue B3. El límite real de recursos Oracle está **[COMPLETAR]** y la prueba de carga k6 permanece pendiente.

**Definición:** 1000 sesiones simultáneas con conexión abierta y actividad intermitente. Supuestos a medir con el corte vertical: 3 ms de CPU por solicitud sin caché y 2 ms de promedio con caché; núcleos útiles de la API: 0,8 en la réplica A y 0,5 en la B (la base de datos usa el resto del servidor 2).

| Perfil de carga | Actividad por usuario | Solicitudes por segundo | Pico (por 3) |
|---|---|---|---|
| Ligero | Una acción cada 30 s | 33 | 100 |
| **Normal (de diseño)** | Una acción cada 10 s | 100 | 300 |
| Intenso | Una acción cada 5 s | 200 | 600 |

Aporte de cada elemento esencial a la capacidad de cómputo de la API:

| Configuración | Núcleos útiles | CPU por solicitud | Capacidad (solicitudes por segundo) | Uso en pico normal (300) | Uso en pico intenso (600) |
|---|---|---|---|---|---|
| Una réplica, sin caché | 0,8 | 3 ms | 267 | 112 % (insuficiente) | 225 % |
| Dos réplicas con balanceador, sin caché | 1,3 | 3 ms | 433 | 69 % | 139 % |
| **Dos réplicas, balanceador y caché** | 1,3 | 2 ms | **650** | **46 %** | **92 % (límite)** |

Conclusión: con **réplicas, balanceador y caché** el perfil normal queda con holgura y el perfil intenso queda en el límite del plan gratuito; este último se declara como **límite conocido**, no como garantía.

| Recurso | Estimación (supuestos) | Margen |
|---|---|---|
| Base de datos | 0,5 núcleo a unos 1,5 ms por consulta: unas 330 consultas por segundo; con 44 % de solicitudes que llegan a la base, el pico normal exige 132 y el intenso 264 | 40 % y 79 % |
| WebSocket | 1000 conexiones de 30 a 50 KB: de 30 a 50 MB repartidos entre réplicas; latido de 30 s equivale a unos 33 mensajes por segundo | Amplio |
| Memoria | API 1,5 GB por réplica y PostgreSQL 3 GB, dentro de los 6 GB de cada servidor | Amplio |
| Conexiones a PostgreSQL | 20 por réplica, 40 en total, bajo el máximo de 100 | Adecuado |
| Alerta masiva | 1000 envíos de push, 20 en paralelo a 150 ms: unos 8 s, fuera de la respuesta al usuario | Adecuado |
| Salida de datos de Oracle | Unos 60 GB al mes frente a 10 TB disponibles | Amplio |

Criterio de aceptación: superar el escenario EQ-01 (prueba de carga con k6 desde fuera de los servidores) con el perfil normal durante 5 minutos sostenidos.

## 5. Comunicación entre componentes

Regla: **lo que necesita respuesta inmediata se resuelve con una llamada a la fachada del módulo; lo que puede ocurrir después se publica como evento.** El detalle de canales, contratos y eventos está en [componentes-arquitectonicos.md](componentes-arquitectonicos.md).

## 6. Proceso de desarrollo y entrega

| Aspecto | Decisión |
|---|---|
| Metodología | **SDD**: constitución del proyecto, especificación por módulo con criterios de aceptación, plan técnico, tareas y verificación con pruebas derivadas de los criterios |
| Control de versiones | Ramas cortas, solicitudes de integración pequeñas y commits convencionales |
| CI/CD | GitHub Actions: verificación, pruebas de arquitectura, integración, revisión de dependencias, construcción de la imagen para Arm, despliegue por SSH, prueba de humo y regreso atrás si falla |
| Pruebas | Unitarias, de casos de uso, de arquitectura (reglas R2, R3, R4 y R6), de integración, de seguridad y de carga (k6) |

## 7. Alcance del primer sprint

Documentación completa (análisis, arquitectura, diseño y modelo C4) y un **corte vertical ejecutable** en `tecnologia/boilerplate-clean-architecture`: reportar una mascota perdida y avisar a los usuarios cercanos, con bandeja de salida, consumidor idempotente y 25 pruebas aprobadas. Los adaptadores en memoria permiten verificar la arquitectura sin infraestructura; los de PostgreSQL, la caché y el filtro JWT son tareas de los siguientes sprints.
