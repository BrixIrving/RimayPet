# Patrones de diseño

Los patrones de diseño son soluciones probadas a problemas frecuentes; se usan solo donde resuelven un problema real del proyecto. Esta tabla indica cuáles se aplican y dónde está el código.

| Patrón | Problema que resuelve en RimayPet | Dónde se aplica | Código |
|---|---|---|---|
| **Fachada** | Los módulos no deben conocer el interior de otros | `index.ts` de cada módulo | `tecnologia/boilerplate-clean-architecture/src/modulos/perfiles/index.ts` |
| **Adaptador** | Conectar los casos de uso con otros módulos y tecnologías sin acoplarse | `ConsultaMascotasPerfiles`, `ServicioPushSimulado` | `tecnologia/boilerplate-clean-architecture/src/modulos/alertas/infraestructura/` |
| **Fábrica** | Un reporte solo debe existir si cumple las reglas del dominio | `ReporteMascotaPerdida.crear` | `tecnologia/boilerplate-clean-architecture/src/modulos/alertas/dominio/reporte.ts` |
| **Observador (publicar y suscribir)** | Avisar a otros módulos sin que el productor los conozca ni los espere | Despachador de eventos | `tecnologia/boilerplate-clean-architecture/src/compartido/eventos/despachador.ts` |
| **Repositorio** | Separar las reglas del acceso a datos | `RepositorioReportes`, `RepositorioPerfiles` | `tecnologia/boilerplate-clean-architecture/src/modulos/alertas/aplicacion/ports.ts` |
| **Unidad de trabajo** | Guardar el cambio y el evento juntos o ninguno | `UnidadDeTrabajo` | `tecnologia/boilerplate-clean-architecture/src/compartido/eventos/unidad-de-trabajo.ts` |
| **Interruptor de circuito** (previsto) | No insistir ante un servicio push caído | Cliente de Web Push | Sprint siguiente |

## Fachada

Los módulos Alertas, Notificaciones y Publicaciones solo conocen `PerfilesFachada`; nunca sus casos de uso, entidades ni tablas.

![Patrón fachada](../../../img/patron-facade.png)

## Adaptador

El caso de uso de Alertas depende del puerto `ConsultaMascotas`; el adaptador `ConsultaMascotasPerfiles` lo traduce hacia la fachada de Perfiles. Lo mismo ocurre con el servicio push: hoy un simulador, mañana Web Push.

![Patrón adaptador](../../../img/patron-adapter.png)

## Fábrica

![Patrón fábrica](../../../img/patron-factory.png)

## Observador (publicar y suscribir)

El productor deja el evento en la bandeja de salida y sigue; el despachador lo entrega a los suscriptores.

![Patrón observador](../../../img/patron-observer.png)

## Repositorio

![Patrón repositorio](../../../img/patron-repository.png)
