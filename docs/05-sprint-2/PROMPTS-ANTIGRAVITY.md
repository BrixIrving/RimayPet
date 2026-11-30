# Prompts para Antigravity

Cómo usarlos: abre la carpeta del repositorio en Antigravity (debe tener `AGENTS.md` en la raíz), pega **un prompt a la vez**, revisa el plan y los cambios que propone antes de aceptarlos y haz un commit por tarea. Después de cada prompt ejecuta `npm test` tú mismo.

## P0. Entorno y Jest
```
Lee AGENTS.md y los documentos que indica. Luego, en tecnologia/boilerplate-clean-architecture:
1. Agrega las dependencias permitidas (express, pg, jose, argon2, ws, web-push, pino, zod, swagger-ui-express, yaml) y de desarrollo (jest, ts-jest o @swc/jest, supertest, @types/*, @redocly/cli).
2. Configura Jest para TypeScript con módulos ES y la extensión .ts en las importaciones, y deja `npm test` ejecutando Jest con cobertura (coverage/ en html y lcov).
3. Porta TODAS las pruebas actuales de src/pruebas (node:test) a Jest sin perder ninguna, incluidas las de arquitectura. Deben seguir pasando.
4. Agrega un docker-compose.yml con PostgreSQL 16 + PostGIS para desarrollo y un .env.example sin valores reales.
Criterio de terminado: `npm test` en verde con el reporte de cobertura. Muéstrame la salida real.
```

## P1. PostgreSQL, unidad de trabajo y bandeja de salida
```
Sigue docs/05-sprint-2/specs/perfiles.md y alertas.md (tareas T-PER-01 a 03 y T-ALE-01, 02, 04).
1. Crea migraciones versionadas en migrations/ (esquemas por módulo, extensión PostGIS, tablas, índice GiST, bandeja de salida y eventos procesados) y un ejecutor que las aplique al iniciar.
2. Implementa los repositorios con `pg` (consultas parametrizadas) de Perfiles y Alertas, y una UnidadDeTrabajo que abra una transacción de PostgreSQL y guarde el cambio y el evento de la bandeja de salida juntos.
3. Pruebas de integración contra la base real (DATABASE_URL): atomicidad (si falla algo no queda ni reporte ni evento), consulta por radio con ST_DWithin y verificación de que usa el índice (EXPLAIN).
Restricciones: respeta R1 a R6; no cambies las pruebas de arquitectura. Cada criterio con su ID en el nombre de la prueba.
```

## P2. Identidad y JWT
```
Implementa la especificación docs/05-sprint-2/specs/identidad.md completa (T-IDE-01 a 08): dominio, casos de uso, adaptadores Argon2id y jose (RS256, 15 minutos), tokens de renovación rotados y revocación de familia, repositorios pg con migración `identidad`, límite de tasa de inicio de sesión y filtro de autenticación reutilizable.
Genera un par de claves RSA solo para desarrollo con un script (no las versiones) y léelas de variables de entorno.
Pruebas de cada criterio CA-IDE-01 a 09 con su ID. Cobertura de dominio y aplicación de 80 % o más.
```

## P3. API, OpenAPI y Swagger
```
Crea src/api.ts con Express como adaptador HTTP: monta los controladores existentes (que no deben depender de Express), el filtro JWT y el manejo de errores en formato RFC 9457, rutas /health/live y /health/ready y Swagger UI en /docs cargando openapi.yaml.
Revisa que openapi.yaml describa EXACTAMENTE los endpoints implementados (rutas, esquemas, códigos de estado y seguridad). Agrega pruebas de contrato con supertest y valida el archivo con `npx @redocly/cli lint openapi.yaml`.
Criterio de terminado: la API arranca con `npm run api`, Swagger UI muestra los endpoints y las pruebas de contrato pasan.
```

## P4. Notificaciones, Web Push y worker
```
Implementa docs/05-sprint-2/specs/notificaciones.md (T-NOT-01 a 05): migración, repositorios, ruta de suscripción, adaptador ServicioWebPush con web-push y VAPID, un simulador configurable por variable de entorno, y src/trabajador.ts que lee la bandeja de PostgreSQL con FOR UPDATE SKIP LOCKED, reintenta con retroceso exponencial y marca como fallido tras 5 intentos.
Pruebas de integración: idempotencia (evento repetido no duplica envíos), caída y reinicio del worker sin pérdida de eventos, y dos workers a la vez sin duplicados.
```

## P5. Publicaciones, caché y dos réplicas
```
Implementa docs/05-sprint-2/specs/publicaciones.md (T-PUB-01 a 06) y la caché del estado público de Alertas (CA-ALE-09 y 10): caché cache-aside en memoria con vencimiento corto, invalidación local y por NOTIFY de PostgreSQL para otras réplicas.
Completa docker-compose.yml y deploy/Caddyfile para levantar Caddy, dos réplicas de la API (una con 0,6 CPU y 1,5 GB y otra con 0,3 CPU y 1,5 GB), el worker y PostgreSQL con 0,6 CPU y 3 GB. Demuestra con una prueba que una publicación hecha en la réplica A invalida la caché de la réplica B.
Agrega contadores de aciertos y fallos de la caché expuestos en una ruta interna /metrics.
```

## P6. Cobertura y GitHub Actions
```
Revisa .github/workflows/ci.yml y hazlo funcionar: PostgreSQL con PostGIS como servicio, npm ci, Jest con cobertura, validación de openapi.yaml y npm audit. Sube el reporte de cobertura como artefacto.
Verifica localmente lo que se pueda y dime qué solo se puede comprobar al subir el repositorio a GitHub. No marques el flujo como verde sin una ejecución real.
```

## P7. Análisis de base de datos y caché
```
Crea un script de datos de prueba (seed) reproducible: 10 000 propietarios con ubicaciones en Ayacucho, 20 000 mascotas, 200 000 publicaciones y 100 000 seguimientos.
Para cada consulta clave (alerta por radio, feed por cursor, feed con OFFSET para comparar, lectura de la bandeja de salida, estado público) ejecuta EXPLAIN (ANALYZE, BUFFERS) SIN y CON el índice correspondiente, y guarda la salida REAL y una tabla comparativa en docs/05-sprint-2/evidencias/bd-y-cache.md. Incluye el uso del pool de conexiones y los aciertos de caché medidos durante una prueba corta.
No inventes tiempos: pega la salida real y comenta qué indica.
```

## P8. Pruebas de carga con k6
```
Usa los guiones de k6/ (carga-progresiva.js, alerta-pico.js, smoke.js). Ejecuta primero smoke.js y corrige lo que falle.
Prepara el script de siembra de usuarios de prueba para que k6 use usuarios distintos. Ejecuta la carga progresiva (250, 500, 1000, 1500 y 2000 usuarios virtuales) contra http://localhost:8080 y guarda la salida real de k6 en docs/05-sprint-2/evidencias/k6-*.txt.
Recuérdame que, si k6 corre en la misma máquina que la aplicación, el resultado no es concluyente, y deja indicado cómo repetirla desde otra máquina o contra los servidores de Oracle.
```

## P9. Escenarios de calidad
```
Para cada escenario EQ-01 a EQ-10 de docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md crea un script o procedimiento reproducible y ejecútalo: caída de una réplica con `docker kill` durante la carga, caída del worker, push caído, token ausente o vencido, acceso a datos ajenos, npm audit, tiempo de despliegue y regreso de versión (simulados si no hay servidor).
Completa docs/05-sprint-2/PLANTILLA-EVIDENCIAS.md con los resultados REALES: comando, entorno, salida, umbral y si cumple o no. Si no cumple, analiza la causa.
```
