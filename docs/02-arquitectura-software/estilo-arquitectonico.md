# Estilo arquitectónico

**Estilo seleccionado: monolito modular.** Una sola aplicación desplegable, organizada en módulos de negocio con fronteras estrictas. Cada módulo tiene su esquema de datos y su fachada pública, y por dentro aplica Clean Architecture. La aplicación se ejecuta en **dos réplicas** detrás de un balanceador, y un **worker** (mismo código) procesa los eventos.

![Estilo y enfoque](../../img/arquitectura-monolito-modular.png)

## Por qué este estilo

| Parte del estilo | Driver al que responde |
|---|---|
| Un solo artefacto y una sola base de datos | DA04 (operar gratis y con una persona) |
| Módulos con fachada y esquema propio | DA06 (cambiar sin afectar a otros módulos) |
| API sin estado en dos réplicas con balanceador y caché | DA01 (1000 usuarios concurrentes) y DA07 (seguir funcionando ante fallos) |
| Eventos con bandeja de salida y worker | DA02 (alertas sin bloquear) |
| PWA con REST y WebSocket | DA08 |

## Estilos considerados

| Criterio | Monolito modular (elegido) | Microservicios | Monolito sin módulos |
|---|---|---|---|
| Complejidad operativa | Baja: un artefacto y una base de datos | Alta: varios servicios, redes y despliegues | Baja |
| Consumo de recursos | Bajo: encaja en 2 OCPU y 12 GB | Alto por proceso y por servicio | Bajo |
| Consistencia entre módulos | Transacciones locales | Eventual, con compensaciones | Transacciones locales |
| Escalado | Clonación de la API detrás del balanceador | Por servicio | Clonación total |
| Aislamiento de fallos | Medio: procesos separados de API y worker | Alto | Bajo |
| Evolución | Extracción de un módulo cuando haga falta | Natural | Difícil: sin fronteras |
| Encaje con una persona y costo cero | Alto | Bajo | Alto |

Se descartan los microservicios porque su costo operativo y de recursos no se justifica con una persona, 2 OCPU gratuitos y un máximo de 1000 usuarios concurrentes. La modularidad estricta conserva su mayor beneficio: poder **extraer un módulo** más adelante (patrón estrangulador), porque cada módulo ya tiene fachada, esquema y eventos propios.

## Cómo se mantienen las fronteras

- Cada módulo es dueño de su esquema y solo se usa mediante su `index.ts`.
- Las dependencias entre módulos siguen una matriz acíclica (ver `arquitectura-inicial.md`).
- Las reglas se verifican con pruebas automáticas en cada integración (ver `enfoque-arquitectonico.md`).

## Limitaciones del estilo

| Limitación | Mitigación |
|---|---|
| No se escala por función, solo por clonación de la API | Caché, balanceador y un worker aparte; extracción de módulos como evolución |
| Las fronteras se erosionan con el tiempo | Pruebas de arquitectura obligatorias en el pipeline |
| Caddy y PostgreSQL son puntos únicos de fallo | Reinicio automático, respaldos nocturnos y guía de recuperación |
