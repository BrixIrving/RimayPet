# Reglas de pruebas y calidad

## Jest
- Todas las pruebas en `src/pruebas/` con extensión `.pruebas.ts` (o `.test.ts`); `npm test` ejecuta Jest con cobertura (`--coverage`) y genera el reporte en `coverage/` (HTML y `lcov`).
- Portar las pruebas actuales (`node:test`) a Jest sin perder ninguna; las pruebas de arquitectura también corren en Jest.
- Nombre de cada prueba: `CA-XXX-NN: descripción` para trazar el criterio.
- Pruebas de integración con PostgreSQL y PostGIS reales (variable `DATABASE_URL`); en CI usan el servicio de GitHub Actions, en local `docker compose up -d postgres`.

## Qué probar
- Dominio y casos de uso: con adaptadores en memoria (rápidas).
- Adaptadores de PostgreSQL: con la base real (incluida la bandeja de salida y el consumidor idempotente).
- API: con `supertest`, contra el contrato OpenAPI (respuestas y códigos de estado).
- Arquitectura: reglas R2, R3, R4 y R6.
- Seguridad: token válido, vencido, ausente y manipulado; acceso a recursos de otro usuario.

## Pruebas de los escenarios de calidad (EQ-01 a EQ-10)
Se ejecutan con herramientas (k6, `docker kill`, Newman) y se documentan en `docs/05-sprint-2/evidencias/`. Cada evidencia incluye: comando exacto, entorno (CPU, memoria, máquina), salida real, umbral, resultado (cumple o no) y conclusión.

## Honestidad de los resultados
Si una medida no se cumple, **se reporta que no se cumple y se analiza por qué** (CPU de la API, de la base de datos, del balanceador o de la máquina de pruebas). No se ajustan umbrales ni resultados para que “pase”.
