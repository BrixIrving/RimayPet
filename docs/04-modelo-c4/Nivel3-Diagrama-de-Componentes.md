# C4 · Nivel 3: diagrama de componentes de la API

Componentes internos del contenedor API desplegado en Render. El conteo de instancias efectivo del servicio está pendiente de confirmación en consola; el diagrama describe el contenedor y sus dependencias, no una cantidad de réplicas.

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph Presentation["Presentacion"]
        Jwt["Filtro JWT"]
        Rate["Limite de tasa"]
        Rest["Controladores REST"]
        Ws["Controlador WebSocket"]
    end
    subgraph Modules["Modulos de negocio"]
        Identity["Identidad"]
        Profiles["Perfiles"]
        Posts["Publicaciones"]
        Messages["Mensajeria"]
        Alerts["Alertas"]
        Notifications["Notificaciones"]
    end
    subgraph Shared["Compartido"]
        Outbox["Bandeja de salida"]
        Unit["Unidad de trabajo"]
        Cache["Cache local"]
    end
    subgraph Adapters["Infraestructura"]
        PgRepo["Repositorios PostgreSQL"]
        Media["Adaptador S3 para R2"]
        Worker["Worker de una pasada"]
    end
    Database[("Neon PostgreSQL y PostGIS")]
    Bucket[("Cloudflare R2")]

    Jwt -->|"protege rutas"| Rest
    Rate -->|"limita solicitudes"| Rest
    Rest -->|"usa casos de uso"| Identity
    Rest -->|"usa casos de uso"| Profiles
    Rest -->|"usa casos de uso"| Posts
    Rest -->|"usa casos de uso"| Messages
    Rest -->|"usa casos de uso"| Alerts
    Ws -->|"entrega mensajes"| Messages
    Profiles -->|"valida identidad"| Identity
    Posts -->|"consulta propietario"| Profiles
    Messages -->|"consulta participantes"| Profiles
    Alerts -->|"consulta mascota y propietario"| Profiles
    Notifications -->|"consulta destinatarios"| Profiles
    Alerts -->|"usa transaccion"| Unit
    Unit -->|"escribe evento"| Outbox
    Worker -->|"despacha pendientes"| Outbox
    Unit -->|"usa"| PgRepo
    Outbox -->|"persiste mediante"| PgRepo
    PgRepo -->|"SQL y LISTEN NOTIFY"| Database
    Media -->|"lectura y escritura"| Bucket
    Database -.->|"notifica invalidaciones"| Cache
```

| Componente | Capa | Tipo | Responsabilidad |
|---|---|---|---|
| Filtro JWT y límite de tasa | Presentación | Middleware | Autenticación y control de solicitudes |
| Controladores REST | Presentación | Controladores | Adaptan rutas HTTP a casos de uso |
| Controlador WebSocket | Presentación | Gateway | Autentica y entrega mensajes en tiempo real |
| Identidad | Aplicación y dominio | Módulo | Registro, sesión, tokens, roles y suspensión |
| Perfiles | Aplicación y dominio | Módulo | Dueños, mascotas y ubicaciones |
| Publicaciones | Aplicación y dominio | Módulo | Publicaciones, medios, seguimiento y feed |
| Mensajería | Aplicación y dominio | Módulo | Conversaciones y mensajes |
| Alertas | Aplicación y dominio | Módulo | Reportes, avistamientos y estado |
| Notificaciones | Aplicación y dominio | Módulo | Procesa eventos y prepara avisos; push simulado en B3 |
| Núcleo compartido | Aplicación | Unidad de trabajo y bandeja de salida | Coordina eventos, transacciones y caché |
| Repositorios PostgreSQL | Infraestructura | Adaptador | Persistencia en Neon |
| Adaptador S3 | Infraestructura | Adaptador | Acceso a medios en R2 |
| Worker | Infraestructura | Proceso programado | Ejecuta el despachador una vez por ejecución de Actions |

Las dependencias entre módulos usan sus fachadas públicas y siguen la matriz verificada por pruebas de arquitectura. El worker programado no es una réplica permanente de la API.

**Archivos PNG y SVG pendientes de redibujado:** actualizar `img/nivel3-componentes.png` y `img/fuentes-svg/nivel3-componentes.svg` para reflejar los seis módulos, los controladores REST/WebSocket, la bandeja de salida y los adaptadores PostgreSQL/R2. No dibujar Caddy ni réplicas como infraestructura activa.
