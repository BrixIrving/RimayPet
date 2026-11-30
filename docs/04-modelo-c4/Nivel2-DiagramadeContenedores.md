# C4 · Nivel 2: diagrama de contenedores

Muestra las aplicaciones, servicios y almacenes de datos que componen RimayPet y cómo se comunican.

![Diagrama de contenedores](../../img/nivel2-contenedores.png)

| Contenedor | Tecnología | Responsabilidad | Requisitos |
|---|---|---|---|
| PWA | React | Interfaz web instalable para dueños y moderadores | RF01 a RF15 |
| Caddy | Caddy 2 | Balanceador de carga, HTTPS y archivos de la PWA | DA01, DA03 |
| API (2 réplicas) | Node.js + TypeScript | Monolito modular de seis módulos; caché en memoria | RF01 a RF15 |
| Worker | Node.js (mismo código que la API) | Despachador de la bandeja de salida y Notificaciones | RF06, RF11 |
| PostgreSQL + PostGIS | Base de datos | Un esquema por módulo, la bandeja de salida y `LISTEN/NOTIFY` | RF01 a RF15 |

Las dos réplicas de la API están en servidores distintos, y el worker y la API se comunican solo a través de PostgreSQL. La PWA sube y descarga medios directamente de Cloudflare R2 con URL firmadas.
