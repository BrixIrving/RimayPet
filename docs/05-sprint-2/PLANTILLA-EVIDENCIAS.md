# Plantilla de evidencias del Sprint 2

Se completa con **resultados reales**. Si una medida no se cumple, se escribe «No cumple» y se analiza la causa. Guardar las salidas y capturas en `docs/05-sprint-2/evidencias/`.

## Entorno de las pruebas

| Dato | Valor |
|---|---|
| Fecha | |
| Máquina que ejecuta la aplicación (CPU, memoria, sistema) | |
| Máquina que ejecuta k6 | |
| ¿Son la misma máquina? | |
| Límites de contenedores (réplica A, réplica B, PostgreSQL) | |
| Versiones (Node.js, PostgreSQL, PostGIS, k6) | |
| Commit probado | |

## Escenarios de calidad

| Escenario | Umbral | Herramienta y comando | Resultado | ¿Cumple? | Evidencia |
|---|---|---|---|---|---|
| EQ-01 1000 usuarios, 95 % en 2 s o menos, errores bajo 1 %, CPU bajo 80 % | | | | | |
| EQ-02 Acierto de caché de 70 % o más | | | | | |
| EQ-03 Reparto máximo 60/40 y mensajes entre réplicas en 2 s o menos | | | | | |
| EQ-04 Caída de una réplica: exclusión en 30 s o menos, recuperación en 60 s o menos | | | | | |
| EQ-05 Caída del worker o del push: respuesta en 1 s o menos y 0 eventos perdidos | | | | | |
| EQ-06 Restauración desde respaldo: 60 min o menos | | | | | |
| EQ-07 Acceso sin token válido: 100 % rechazado | | | | | |
| EQ-08 Acceso a datos ajenos: 0 accesos indebidos | | | | | |
| EQ-09 Despliegue en 10 min o menos y regreso en 5 min o menos | | | | | |
| EQ-10 Reconstrucción del entorno en 60 min o menos | | | | | |

## Carga progresiva con k6 (perfil normal: una acción cada 10 s)

| Usuarios virtuales | Solicitudes por segundo | p95 (ms) | Errores (%) | CPU réplica A | CPU réplica B | CPU PostgreSQL | Observación |
|---|---|---|---|---|---|---|---|
| 250 | | | | | | | |
| 500 | | | | | | | |
| 1000 | | | | | | | |
| 1500 | | | | | | | |
| 2000 | | | | | | | |

**Análisis:** ¿a partir de qué carga se degrada?, ¿qué recurso se agota primero?, ¿coincide con la estimación del diseño (perfil normal con holgura, perfil intenso al límite)?

## Base de datos

| Consulta | Sin índice (ms) | Con índice (ms) | Plan antes | Plan después | Conclusión |
|---|---|---|---|---|---|
| Alerta por radio (ST_DWithin) | | | | | |
| Feed por cursor | | | | | |
| Feed con OFFSET (comparación) | | | | | |
| Lectura de la bandeja de salida | | | | | |
| Estado público de una alerta | | | | | |

## Caché

| Medida | Sin caché | Con caché |
|---|---|---|
| p95 del feed (ms) | | |
| Consultas por segundo a PostgreSQL | | |
| Aciertos de caché (%) | — | |
| Invalidación entre réplicas (ms) | — | |

## Conclusión del sprint
- ¿Se respetaron las decisiones arquitectónicas (ADR)?
- ¿Qué atributos se cumplieron y cuáles no? ¿Por qué?
- ¿Qué cambiaría en el diseño a partir de lo medido?
