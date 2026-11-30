# Principios de diseño

## SOLID aplicado al módulo Alertas

SOLID es un conjunto de cinco reglas para escribir código claro, mantenible y flexible. La figura muestra cómo se aplica cada una en el módulo Alertas.

![SOLID en el módulo Alertas](../../../img/solid-modulo-alertas.png)

## Inversión de dependencias

El caso de uso `ReportarMascotaPerdida` (Aplicación) depende del contrato `RepositorioReportes`, no de una base de datos concreta. La Infraestructura implementa ese contrato, de modo que la dependencia de código apunta hacia la Aplicación. Hoy se usa un repositorio en memoria; el de PostgreSQL se agrega sin modificar el caso de uso.

![Principio de inversión de dependencias](../../../img/principio-dip.png)

## Otros principios aplicados

| Principio | Aplicación en RimayPet |
|---|---|
| Separación de responsabilidades | Cuatro capas por módulo y un módulo por contexto de negocio |
| Ocultar la información | Un módulo solo expone su fachada; lo demás es interno |
| Simplicidad (KISS) | Sin Redis ni réplica de base de datos hasta que las mediciones lo exijan |
| No construir lo que no se necesita (YAGNI) | La IA y las funciones de la versión 1.2 se prevén, no se implementan |
| Una sola fuente de verdad | Las especificaciones son la referencia de los criterios de aceptación y las pruebas |
| Fallar de forma explícita | Errores de dominio, de autorización y de recurso inexistente con código HTTP propio |

## Cómo se verifican

La prueba de arquitectura (`src/pruebas/arquitectura.pruebas.ts`) comprueba las reglas R2, R3, R4 y R6; las pruebas de casos de uso comprueban la autorización por propiedad y la atomicidad entre el cambio y el evento.
