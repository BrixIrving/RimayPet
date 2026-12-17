# C4 · Nivel 2: diagrama de contenedores

Vista de la topología B3 que sirve la demo pública. La configuración declarada se contrasta con las respuestas HTTP guardadas en [evidencias](../06-sprint-3/evidencias/verificacion-lectura.txt); planes, regiones y recursos reales que dependen de consola quedan como `[COMPLETAR]`.

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    subgraph Client["Cliente"]
        Browser["Navegador"]
    end
    subgraph Vercel["Vercel"]
        PWA["PWA React estatica"]
        Rewrites["Rewrites API y health"]
    end
    subgraph Render["Render"]
        API["API Node.js 24"]
        Swagger["Swagger en docs"]
    end
    subgraph Data["Datos y medios"]
        Neon[("Neon PostgreSQL y PostGIS")]
        R2[("Cloudflare R2")]
    end
    subgraph Actions["GitHub Actions"]
        Worker["Worker programado cada 5 minutos"]
        CI["CI y build de PWA"]
        Publish["Publicacion de imagenes Arm64"]
    end
    subgraph Registry["GitHub Container Registry"]
        Images["Imagen API y respaldo"]
    end
    Oracle["Despliegue Oracle opcional"]

    Browser -->|"HTTPS"| PWA
    Browser -->|"rutas same-origin"| Rewrites
    Rewrites -->|"HTTPS"| API
    Browser -->|"acceso directo a docs"| Swagger
    API -->|"SQL y eventos"| Neon
    API -->|"emite URL firmadas"| R2
    Browser -->|"transfiere medios con URL firmada"| R2
    Worker -->|"procesa eventos en una pasada"| Neon
    CI -->|"checks del commit"| PWA
    CI -->|"checks del commit"| API
    Publish -->|"publica"| Images
    Images -.->|"solo si se habilita Oracle"| Oracle
```

| Contenedor o servicio | Tecnología | Responsabilidad | Estado |
|---|---|---|---|
| PWA | React, Vite y Vercel | Interfaz web instalable; las rutas `/api/v1/*` y `/health/*` usan rewrites | Activo |
| API | Node.js 24, TypeScript y Render | Monolito modular, API REST y WebSocket; Swagger directo en `/docs` | Activo; región, plan e instancias: `[COMPLETAR]` |
| Base de datos | Neon PostgreSQL y PostGIS | Persistencia de módulos, eventos y bandeja de salida | Activo; versión y recursos: `[COMPLETAR]` |
| Medios | Cloudflare R2 | Almacenamiento de archivos | Configurado; datos de consola: `[COMPLETAR]` |
| Worker | Node.js 24 en GitHub Actions | Una pasada de procesamiento cada cinco minutos; no es un proceso permanente | Workflow configurado; cuotas: `[COMPLETAR]` |
| CI/CD | GitHub Actions, Render y Vercel | Verifica cambios; los proveedores publican al pasar los checks | Configurado |
| Registro de imágenes | GitHub Container Registry | Imágenes Arm64 para el flujo Oracle opcional | Publicación configurada; no implica que Oracle esté activo |

La PWA llama a la API mediante los rewrites de Vercel. La API y el worker comparten Neon; el worker usa `NEON_DATABASE_URL` y notificaciones push simuladas. La API prepara URL firmadas y el navegador transfiere los medios directamente a Cloudflare R2. No hay Caddy ni dos réplicas Oracle en la topología B3.

`produccion.yml` publica imágenes en GHCR; su job Oracle solo se ejecuta si `ORACLE_PRODUCTION_ENABLED=true`. La ejecución exitosa de CI y el último worker programado se registran en [PLANTILLA-EVIDENCIAS-S3.md](../06-sprint-3/PLANTILLA-EVIDENCIAS-S3.md).

**Archivos PNG y SVG pendientes de redibujado:** reemplazar la vista antigua de Caddy, dos API y PostgreSQL local por la topología Vercel, Render, Neon, R2 y worker de GitHub Actions. Mantener el despliegue Oracle como ruta condicional, claramente separada del flujo activo.
