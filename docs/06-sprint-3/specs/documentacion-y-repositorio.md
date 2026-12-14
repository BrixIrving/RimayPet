# Especificación: documentación técnica y repositorio

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-DOC-01 | `docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md` describe lo que realmente está desplegado (proveedor, región, instancias, contenedores por servidor, red, versiones y variables sin valores secretos), sin IP públicas |
| CA-DOC-02 | Los diagramas C4 de los niveles 2 y 3 (`docs/04-modelo-c4/` e `img/`) reflejan lo implementado, incluidas la PWA servida por Caddy y el flujo de despliegue |
| CA-DOC-03 | `docs/06-sprint-3/PROCEDIMIENTO-DESPLIEGUE.md` permite a otra persona reproducir el despliegue siguiendo los pasos |
| CA-DOC-04 | El `README.md` de la raíz explica cómo ejecutar en local y cómo se despliega, y enlaza la documentación |
| CA-DOC-05 | El repositorio tiene un historial de commits por tarea, un `.gitignore` que excluye secretos, `node_modules` y `coverage`, y está compartido con Lizbeth.jaico@unsch.edu.pe si es privado |
| CA-DOC-06 | Las cifras de recursos de Oracle en todos los documentos coinciden con el límite que muestra la consola |
| CA-DOC-07 | Las evidencias del sprint están en `docs/06-sprint-3/evidencias/` (capturas, salida de `verificar-despliegue.sh`, ejecución del flujo) |

## Tareas técnicas
- [ ] T-DOC-01 Escribir `ARQUITECTURA-IMPLEMENTADA.md` con los valores reales
- [ ] T-DOC-02 Actualizar los diagramas C4 y sus archivos `.md`
- [ ] T-DOC-03 Escribir `PROCEDIMIENTO-DESPLIEGUE.md` a partir de la guía de Oracle
- [ ] T-DOC-04 Actualizar el `README.md` de la raíz
- [ ] T-DOC-05 Revisar secretos y archivos innecesarios en el repositorio (`git ls-files`, búsqueda de claves)
- [ ] T-DOC-06 Corregir las cifras de recursos según la consola
- [ ] T-DOC-07 Guardar las evidencias
