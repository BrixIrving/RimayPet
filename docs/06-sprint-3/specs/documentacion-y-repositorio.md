# Especificación: documentación técnica y repositorio

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-DOC-01 | `docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md` describe la topología B3 activa (Vercel, Render, Neon, R2 y GitHub Actions), sus rutas, versiones y variables por nombre, sin IP públicas ni secretos; los datos reales no disponibles se marcan `[COMPLETAR]` |
| CA-DOC-02 | Los diagramas C4 de los niveles 1 a 3 reflejan B3 y distinguen el flujo Oracle opcional; las fuentes Mermaid están en `docs/04-modelo-c4/` y las imágenes PNG/SVG se regeneran o se documentan como pendientes |
| CA-DOC-03 | `docs/06-sprint-3/PROCEDIMIENTO-DESPLIEGUE.md` permite reproducir B3 y advierte qué verificaciones escriben en producción |
| CA-DOC-04 | El `README.md` de la raíz explica cómo ejecutar en local y cómo se despliega, y enlaza la documentación |
| CA-DOC-05 | El repositorio tiene un historial de commits por tarea, un `.gitignore` que excluye secretos, `node_modules` y `coverage`, y está compartido con Lizbeth.jaico@unsch.edu.pe si es privado |
| CA-DOC-06 | Las cifras Oracle confirmadas coinciden con la consola; si no se tiene acceso o Oracle no está activo, las cuotas se marcan `[COMPLETAR]` y los valores anteriores se etiquetan como supuestos de diseño |
| CA-DOC-07 | `docs/06-sprint-3/evidencias/` contiene salidas observadas con fecha/commit; las capturas, la prueba que escribe datos y el flujo extremo a extremo no se marcan como hechos hasta ejecutarlos |

## Tareas técnicas
- [x] T-DOC-01 Escribir `ARQUITECTURA-IMPLEMENTADA.md`; completar con `[COMPLETAR]` los datos que solo están en las consolas
- [ ] T-DOC-02 Actualizar los diagramas C4 y sus archivos `.md`; Markdown actualizado, PNG/SVG pendiente de redibujado
- [x] T-DOC-03 Escribir `PROCEDIMIENTO-DESPLIEGUE.md` para la topología B3
- [x] T-DOC-04 Actualizar el `README.md` de la raíz
- [x] T-DOC-05 Revisar secretos y archivos innecesarios (`git ls-files`, búsqueda de claves) y excluir secretos, `node_modules` y `coverage`
- [ ] T-DOC-06 Corregir las cifras de recursos según la consola; acceso a cuotas Oracle no disponible, valores marcados `[COMPLETAR]`
- [ ] T-DOC-07 Guardar las evidencias; se guardó health de solo lectura y un registro de CI/worker, quedan pendientes capturas y flujo extremo a extremo
