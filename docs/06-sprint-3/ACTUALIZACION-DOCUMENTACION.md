# Qué actualizar en la documentación

La guía pide «arquitectura implementada, diagramas C4, configuración y procedimiento de integración y despliegue».

## 1. Datos de infraestructura (corregir con lo real)

| Dato | Dónde aparece | Qué hacer |
|---|---|---|
| Recursos de Oracle (hoy «2 OCPU y 12 GB») | `docs/01-analisis-de-sistema/05-restricciones.md`, `04-atributos-de-calidad.md`, ADR-005, `docs/02-arquitectura-software/*`, README raíz y los informes y presentaciones | Confirmar el límite en tu consola. Si es distinto, corregir todos los lugares |
| Proveedor, región y tipo de instancia | Nuevo: `docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md` | Escribir los valores reales |
| Dominio público | Idem | Solo el dominio; **sin IP ni secretos** |

Para ubicar las menciones: `grep -rn "12 GB\|2 OCPU\|24 GB\|4 OCPU" docs README.md`.

## 2. Diagramas C4 (reflejar lo implementado)

| Nivel | Cambio |
|---|---|
| 1 Contexto | Sin cambios de fondo; verificar que los sistemas externos coincidan con los realmente usados |
| 2 Contenedores | Agregar la **PWA servida por Caddy**, Swagger UI en la API, el servicio de respaldo, el registro de imágenes (GitHub Container Registry) y el flujo de despliegue desde GitHub Actions |
| 3 Componentes | Verificar los módulos de la API contra `src/` (nombres reales, incluida Mensajería con WebSocket) |
| 4 Código | Sin cambios salvo que el código del caso de uso haya cambiado |

Regenerar los diagramas con la misma herramienta o con draw.io y reemplazar los PNG y SVG de `img/`.

## 3. Documentos nuevos o ampliados
- `docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md`: qué está desplegado en cada servidor, versiones, puertos, red y variables (sin valores secretos).
- `docs/06-sprint-3/PROCEDIMIENTO-DESPLIEGUE.md`: resumen del procedimiento (esta guía) y enlace a `deploy/OPERACION-PRODUCCION.md`.
- `README.md` de la raíz: cómo ejecutar en local (`docker compose up`) y cómo se despliega.

## 4. Lo que no se debe escribir
- Resultados que no se midieron (por ejemplo, «se verificó el respaldo en producción» si no se hizo).
- IP públicas, claves, tokens o contraseñas.
