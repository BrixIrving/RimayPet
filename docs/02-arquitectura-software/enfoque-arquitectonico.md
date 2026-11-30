# Enfoque arquitectónico: Clean Architecture

| Elemento | Descripción aplicada a RimayPet |
|---|---|
| **Enfoque** | Clean Architecture (arquitectura limpia), aplicada **dentro de cada módulo** del monolito. |
| **Objetivo** | Separar responsabilidades y hacer que las dependencias apunten hacia el dominio. |
| **Problema que resuelve** | Evita que las reglas del negocio (por ejemplo, el radio de una alerta o quién puede reportar una mascota) queden atadas a PostgreSQL, a la caché, al servicio push o al framework web. |
| **Capas** | Presentación, Aplicación, Dominio e Infraestructura. |
| **Beneficios** | Pruebas del dominio sin infraestructura; cambio de proveedor sin tocar el negocio; código ordenado para una sola persona. |

![Clean Architecture en un módulo](../../img/arquitectura-limpia-modulo.png)

## Capas de cada módulo

| Carpeta | Capa | Contenido | Ejemplo en Alertas |
|---|---|---|---|
| `dominio/` | Dominio | Entidades, objetos de valor y reglas de negocio | `ReporteMascotaPerdida`, `Ubicacion`, `RadioBusqueda` |
| `aplicacion/` | Aplicación | Casos de uso y puertos | `ReportarMascotaPerdida`, `RepositorioReportes`, `ConsultaMascotas` |
| `presentacion/` | Presentación | Controladores REST y WebSocket | `ControladorAlertas` |
| `infraestructura/` | Infraestructura | Adaptadores a tecnologías y a otros módulos | `RepositorioReportesMemoria`, `ConsultaMascotasPerfiles` |
| `index.ts` | Fachada | Único punto de entrada para los demás módulos | `crearModuloAlertas` |

## Reglas de arquitectura

Las verifica automáticamente `src/pruebas/arquitectura.pruebas.ts`; una violación hace fallar el pipeline.

| Regla | Enunciado |
|---|---|
| R1 | Cada módulo es dueño de su esquema; ninguna consulta cruza esquemas |
| R2 | Un módulo solo usa a otro mediante su fachada (`index.ts`) |
| R3 | Las dependencias entre módulos siguen la matriz permitida y no forman ciclos |
| R4 | Presentación → Aplicación → Dominio; la Infraestructura implementa los puertos |
| R5 | La comunicación asíncrona usa eventos con bandeja de salida y consumidores idempotentes |
| R6 | El Dominio solo importa archivos de su propio dominio |

## Profundidad por módulo

| Módulo | Aplicación de Clean Architecture | Motivo |
|---|---|---|
| Alertas, Perfiles, Identidad | Completa | Concentran reglas de negocio y de seguridad |
| Publicaciones, Mensajería, Notificaciones | Más ligera en la infraestructura | Predominan el feed, las conexiones y la reacción a eventos |

## Comparación con la arquitectura hexagonal

| Aspecto | Clean Architecture | Hexagonal |
|---|---|---|
| Estructura | Capas concéntricas | Núcleo con puertos y adaptadores |
| Casos de uso | Capa propia (Aplicación) | Dentro del núcleo |
| Decisión | **Elegida**: cada historia de usuario se mapea a un caso de uso explícito y las cuatro capas facilitan la documentación | Equivalente en la práctica; su idea de puertos y adaptadores se conserva |

## Patrones arquitectónicos aplicados

| Patrón | Problema que resuelve | Dónde se aplica | Atributo |
|---|---|---|---|
| Monolito modular | Complejidad operativa sin perder fronteras | Todo el backend | Desplegabilidad |
| Clean Architecture (puertos y adaptadores) | Dependencia del negocio hacia las tecnologías | Cada módulo | Mantenibilidad |
| Fachada de módulo | Acoplamiento entre módulos | `index.ts` de cada módulo | Mantenibilidad |
| Eventos de dominio con bandeja de salida (outbox) | Perder o duplicar eventos al publicar | Alertas, Mensajería, Identidad | Disponibilidad |
| Consumidor idempotente | Efectos repetidos ante reintentos | Notificaciones, Perfiles | Disponibilidad |
| Unidad de trabajo | Cambio y evento sin consistencia | Casos de uso | Disponibilidad |
| Repositorio | Acceso a datos mezclado con las reglas | Infraestructura de cada módulo | Mantenibilidad |
| Réplicas sin estado con balanceador | Un solo núcleo no alcanza | API en los dos servidores | Escalabilidad y disponibilidad |
| Cache-aside con invalidación | Lecturas repetidas del feed | Publicaciones | Escalabilidad |
| Adaptador y estrategia | Dependencia de proveedores externos | R2 y Web Push | Mantenibilidad |
| Reintento con retroceso e interruptor de circuito | Fallas de servicios externos | Worker de notificaciones | Disponibilidad |
| Autenticación sin estado (JWT) con renovación rotada | Estado de sesión en el servidor | Identidad y filtro de la API | Escalabilidad y seguridad |
| Limitación de tasa | Abuso y picos | Filtro de la API | Seguridad y escalabilidad |
| Comprobación de salud | Detectar réplicas enfermas | API y worker | Disponibilidad |
| Estrangulador (futuro) | Extraer un módulo sin reescribir | Cualquier módulo | Escalabilidad |

## Buenas prácticas

| Área | Práctica | Verificación |
|---|---|---|
| Arquitectura | Registrar cada decisión como ADR, documentar con el modelo C4 y convertir las reglas de dependencia en pruebas automáticas | Revisión de ADR; pruebas de arquitectura |
| Dominio | Un módulo por contexto delimitado; lenguaje común entre historias, código y datos | Revisión de la especificación |
| Código | TypeScript en modo estricto; funciones pequeñas; el Dominio sin dependencias externas | Pruebas de arquitectura y revisión |
| Datos | Migraciones versionadas, índices para cada consulta frecuente y ninguna consulta entre esquemas | Pruebas de integración |
| API | Contrato primero (OpenAPI), paginación por cursor, errores uniformes e idempotencia donde corresponda | Validación del contrato |
| Seguridad | Mínimo privilegio, secretos fuera del repositorio, entrada validada, autorización por propiedad y auditoría | Pruebas de seguridad y revisión de dependencias |
| Pruebas | Cada criterio de aceptación tiene al menos una prueba; priorizar pruebas rápidas | Trazabilidad criterio, prueba y resultado |
| CI/CD | Cambios pequeños, etapas obligatorias, construcción reproducible y regreso atrás probado | Pipeline |
| Observabilidad | Registros JSON con identificador de correlación, rutas de salud y alertas de CPU y memoria | Prueba de diagnóstico |
| Operación | Configuración por entorno, respaldos con simulacro de restauración y guía de operación | Simulacro mensual |
| Documentación | Documentación como código en el repositorio y especificaciones vivas | Revisión en cada integración |
| Control de versiones | Commits convencionales, ramas cortas y solicitudes de integración pequeñas | Reglas de la rama principal |
