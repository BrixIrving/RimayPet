# Drivers arquitectónicos

Estos drivers conservan los objetivos del diseño inicial. La referencia a dos servidores Oracle no describe el despliegue B3 activo; el límite de recursos Oracle observado queda **[COMPLETAR]**.

Un driver es un requisito, atributo o restricción que influye de forma significativa en la arquitectura.

| ID | Driver | Origen | Problema que plantea | Decisión que responde |
|---|---|---|---|---|
| **DA01** | Atender hasta 1000 usuarios concurrentes con dos servidores | AC01, RC06 | Un núcleo por servidor no alcanza para la carga sin ayuda | Dos réplicas de la API, balanceador y caché (ADR-005, ADR-006) |
| **DA02** | Propagar una alerta sin bloquear a quien la origina | AC01, AC02, RF06 | Avisar a muchos usuarios no puede retrasar la respuesta | Eventos con bandeja de salida y worker (ADR-003) |
| **DA03** | Proteger los datos y las comunicaciones | AC03 | Hay datos personales y de ubicación | JWT, Argon2id y HTTPS (ADR-007) |
| **DA04** | Operar gratis y con una sola persona | RC01, RC02 | Recursos y tiempo muy limitados | Monolito modular y Docker Compose (ADR-001, ADR-010) |
| **DA05** | Entregar cambios de forma automática, reproducible y reversible | AC04 | Despliegues manuales son lentos y riesgosos | CI/CD con GitHub Actions e imagen única (ADR-010) |
| **DA06** | Cambiar una funcionalidad sin afectar a otras | Mantenibilidad | Los cambios no deben propagarse entre módulos | Módulos con fachadas y Clean Architecture (ADR-001, ADR-002) |
| **DA07** | Seguir funcionando ante fallos de un componente | AC02 | Un servidor o un servicio puede caerse | Réplicas, reinicio automático, respaldos y degradación controlada (ADR-005, ADR-010) |
| **DA08** | Comunicar la interfaz con el servidor por REST y WebSocket | RC03 | El tiempo real exige un canal persistente | PWA con API REST y canal WebSocket repartido entre réplicas (ADR-003, ADR-008) |

**Priorización:** (1) DA01 y DA02; (2) DA03, DA04 y DA07; (3) DA05, DA06 y DA08.
