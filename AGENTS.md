# Reglas del proyecto RimayPet (para agentes de código)

RimayPet es una red social para dueños de mascotas de Ayacucho con alerta geolocalizada de mascotas perdidas. Este archivo se lee al inicio de cada tarea. Si algo aquí contradice una instrucción puntual, **pregunta antes de continuar**.

## Documentos que debes leer antes de programar
1. `docs/02-arquitectura-software/estilo-arquitectonico.md`, `enfoque-arquitectonico.md` y `arquitectura-inicial.md`
2. `docs/01-analisis-de-sistema/07-decisiones-arquitectonicas.md` (ADR) y `08-escenarios-atributos-calidad.md`
3. La especificación de la funcionalidad en `docs/05-sprint-2/specs/`
4. El código existente en `tecnologia/boilerplate-clean-architecture/src` (corte vertical de Alertas)

## Arquitectura (no negociable)
- **Estilo:** monolito modular. Un solo artefacto, seis módulos: identidad, perfiles, publicaciones, mensajeria, alertas, notificaciones, más `compartido`.
- **Enfoque:** Clean Architecture dentro de cada módulo, con carpetas `dominio/`, `aplicacion/`, `presentacion/`, `infraestructura/` e `index.ts` (fachada).
- Reglas **R1 a R6** (ver `.agents/rules/arquitectura.md`). Las pruebas de arquitectura (`src/pruebas/arquitectura.pruebas.ts`) **nunca se debilitan ni se borran para hacer pasar un cambio**: se corrige el código.

## Tecnologías permitidas (no agregues otras sin pedir permiso)
Node.js 22 y TypeScript (modo estricto, ESM), Express, `pg`, `jose` (JWT RS256), `argon2` (Argon2id), `ws`, `web-push`, `pino`, `zod`, `@aws-sdk/client-s3` (Cloudflare R2), `swagger-ui-express` y `yaml` o `js-yaml` (OpenAPI), Jest con `ts-jest` o `@swc/jest`, `supertest`, `@redocly/cli` (validar OpenAPI), PostgreSQL 16 con PostGIS, Docker y Docker Compose, GitHub Actions, k6.

## Cómo trabajar (SDD)
1. Lee la especificación de la funcionalidad. Cada criterio de aceptación tiene un ID (por ejemplo `CA-ALE-03`).
2. Escribe primero la prueba y pon el ID en su nombre: `it('CA-ALE-03: rechaza un radio fuera de rango', ...)`.
3. Implementa lo mínimo para que pase. Marca la tarea como hecha en la especificación (`- [x]`).
4. Un commit por tarea, con Conventional Commits en español (`feat(alertas): ...`, `test(...)`, `docs(...)`, `chore(...)`).

## Calidad
- Todo cambio debe dejar en verde `npm test` (Jest, con cobertura) y las pruebas de arquitectura.
- Umbrales de cobertura: dominio y aplicación 80 % o más de líneas. Si no se alcanza, dilo; no bajes el umbral en silencio.
- Los errores HTTP usan el formato de problemas HTTP (RFC 9457): `type`, `title`, `status`, `detail`.

## Seguridad y datos
- Secretos y claves solo en variables de entorno; nunca en el repositorio. Consultas SQL siempre parametrizadas. Ver `.agents/rules/seguridad-y-datos.md`.

## Prohibido
- Romper una frontera de módulo (importar clases internas de otro módulo o consultar tablas de otro esquema).
- Inventar resultados: **no escribas números de cobertura, de k6 ni de rendimiento que no hayas ejecutado**. Pega la salida real del comando y guarda el archivo en `docs/05-sprint-2/evidencias/`.
- Marcar una tarea como terminada sin haber ejecutado su prueba.
- Dejar secretos, claves privadas o archivos `.env` en commits.

## Definición de terminado de una tarea
Código y pruebas en verde, criterios de aceptación cubiertos por pruebas con su ID, especificación actualizada, OpenAPI actualizado si cambió un endpoint, commit hecho y un resumen de lo que se ejecutó (comando y resultado).
