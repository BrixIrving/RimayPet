# Reglas de arquitectura

| Regla | Enunciado |
|---|---|
| R1 | Cada módulo es dueño de su esquema de PostgreSQL; ninguna consulta cruza esquemas. |
| R2 | Un módulo solo usa a otro mediante su fachada (`index.ts`) con DTO inmutables; nunca importa sus clases internas. |
| R3 | Las dependencias entre módulos siguen la matriz y no forman ciclos. |
| R4 | Presentación → Aplicación → Dominio; la Infraestructura implementa los puertos de la Aplicación. La Aplicación no importa Infraestructura ni Presentación. |
| R5 | Lo que puede ocurrir después se publica como evento en la **bandeja de salida**, en la misma transacción que el cambio; los consumidores son idempotentes. |
| R6 | El Dominio solo importa archivos de su propio dominio (sin bibliotecas ni infraestructura). |

## Matriz de dependencias permitidas
- identidad: ninguna.
- perfiles: identidad.
- publicaciones, mensajeria, alertas, notificaciones: perfiles.
- `compartido` no depende de ningún módulo.
- La comunicación entre módulos en sentido contrario se hace con eventos.

## Estructura de un módulo
`dominio/` (entidades, objetos de valor, reglas, errores), `aplicacion/` (casos de uso y puertos), `presentacion/` (controladores; no deben depender del framework: reciben datos y devuelven estado y cuerpo), `infraestructura/` (repositorios `pg`, clientes externos, adaptadores hacia otros módulos), `index.ts` (fachada pública y función `crearModulo...`).

## Composición
Solo `src/composicion.ts` conoce las implementaciones concretas. Los puntos de entrada son `src/api.ts` (API) y `src/trabajador.ts` (worker de eventos): el mismo código con distinto comando.

## Eventos y bandeja de salida
- Caso de uso: `UnidadDeTrabajo.ejecutar(tx => { guardar(...); tx.publicar(evento); })`. En producción abre una transacción de PostgreSQL.
- Despachador: lee con `FOR UPDATE SKIP LOCKED`, entrega al menos una vez, reintenta con retroceso exponencial y tras 5 fallos marca el evento como fallido.
- Consumidor: guarda `(consumidor, id_evento)` en la tabla de eventos procesados antes de dar el efecto por hecho.

## Caché
Patrón cache-aside en memoria dentro de cada réplica, con vencimiento corto. Al cambiar un dato se invalida la entrada local y se emite `NOTIFY` para que las demás réplicas la invaliden. No se agrega Redis salvo que una medición lo justifique.
