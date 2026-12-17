# Guía de actualización de la documentación

La demo pública usa la topología B3: Vercel para la PWA, Render para la API, Neon para PostgreSQL/PostGIS, Cloudflare R2 para medios y GitHub Actions para el worker programado. La ruta Oracle de dos servidores es opcional y no debe presentarse como activa sin evidencia de consola y un despliegue confirmado.

## 1. Datos de infraestructura

Completar `docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md` con los datos observados en las consolas de Vercel, Render, Neon, Cloudflare y GitHub. Si región, plan, instancias, cuotas o recursos no están disponibles, escribir `[COMPLETAR]`. No copiar IP públicas, claves, tokens, contraseñas ni URL de conexión.

Los valores 2 OCPU/12 GB y 1 OCPU/6 GB aparecen en documentos del diseño inicial Oracle. No son recursos confirmados de la demo B3. Mantenerlos solo como supuestos de diseño, etiquetados como no verificados; la cuota Oracle actual queda `[COMPLETAR]` hasta que se consulte la consola.

## 2. Diagramas C4

| Nivel | Contenido que debe reflejar |
|---|---|
| 1 Contexto | Actores, RimayPet y Cloudflare R2; no representar Web Push como proveedor activo porque está simulado |
| 2 Contenedores | PWA en Vercel, API en Render, PostgreSQL/PostGIS en Neon, medios R2, worker periódico y CI/CD de GitHub Actions; mostrar Oracle solo como ruta condicional |
| 3 Componentes | Los seis módulos reales, REST/WebSocket, núcleo compartido, repositorios y adaptador R2 |
| 4 Código | Caso de uso y secuencia del módulo Alertas; no es necesario redibujarlo por el despliegue B3 |

Las fuentes Mermaid actualizadas están en los `.md` de `docs/04-modelo-c4/`. Si no se regeneran los PNG/SVG, entregar una lista concreta de cambios a dibujar y marcar los archivos de imagen pendientes.

## 3. Documentación

- `ARQUITECTURA-IMPLEMENTADA.md`: topología activa, flujo, variables por nombre y datos de consola pendientes.
- `PROCEDIMIENTO-DESPLIEGUE.md`: reproducción de B3 y advertencias para pruebas que escriben en producción.
- `README.md`: ejecución local, demo y despliegue actual.
- `evidencias/`: solo salidas reales, capturas y enlaces con fecha/commit. No crear evidencia ficticia ni presentar checks de salud como prueba del flujo completo.

## 4. No afirmar sin evidencia

- Cifras de capacidad, rendimiento, disponibilidad o recursos de proveedor.
- Despliegues Oracle, dos réplicas, balanceo, rollback o respaldos que no se hayan ejecutado.
- Entrega real de Web Push cuando `PUSH_SIMULADO=true`.
- Resultados de `verificar-despliegue.sh` sin ejecutarlo en un entorno autorizado; el script crea datos en el destino.
