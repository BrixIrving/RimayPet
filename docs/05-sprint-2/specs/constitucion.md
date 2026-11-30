# Constitución del proyecto (resumen)

La versión completa de las reglas está en `AGENTS.md` y en `.agents/rules/`.

1. Monolito modular con Clean Architecture por módulo.
2. Un módulo solo usa a otro mediante su fachada; los datos de cada módulo viven en su esquema.
3. Los efectos posteriores se publican como eventos con bandeja de salida; los consumidores son idempotentes.
4. Especificación primero: cada criterio de aceptación tiene al menos una prueba con su ID.
5. Seguridad por defecto: autenticación, autorización por propiedad, entrada validada y secretos fuera del repositorio.
6. Los resultados de pruebas se ejecutan y se documentan tal cual, aunque no cumplan el umbral.
