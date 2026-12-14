# Plan B de despliegue

La guía acepta cualquier proveedor («AWS, Azure, Google Cloud, Render, Railway, Vercel, entre otros») y también «un mecanismo de instalación y ejecución». Lo que no acepta es llegar sin nada operativo.

## Cuándo activarlo
Si **al segundo día** no tienes al menos un servidor Oracle con Docker funcionando, activa el plan B. No esperes al último día.

## Opciones, de más a menos parecida al diseño

| Opción | Qué se despliega | Ventajas | Límites |
|---|---|---|---|
| **B1. Un solo servidor Oracle** | Todo el Compose en una instancia (en vez de dos) | Mismo proveedor y documentación; solo cambian los límites de recursos | Pierdes la separación entre servidores y debes decirlo |
| **B2. Una máquina virtual en otro proveedor** | El mismo Docker Compose en una sola máquina con Docker | Mucho más fácil de conseguir | Puede costar dinero o tener plan de prueba limitado; hay que verificarlo |
| **B3. Servicios gestionados** (Render, Railway, etc.) | La API y el worker como servicios, PostgreSQL gestionado, PWA como sitio estático | Despliegue rápido | Cada plataforma tiene sus límites gratuitos y cambia; hay que revisar si ofrece PostGIS y WebSocket |
| **B4. Tu equipo con un túnel público** | Compose local expuesto con un túnel (por ejemplo Cloudflare Tunnel) | Funciona hoy | Solo está operativo mientras tu equipo está encendido y conectado; el docente debe aceptarlo como «mecanismo de ejecución» |

No verifiqué los planes gratuitos actuales de Render, Railway ni de ningún proveedor distinto de Oracle; confírmalos antes de depender de ellos.

## Cómo adaptar el proyecto al plan B
1. Elige una sola máquina: `docker-compose.yml` ya levanta Caddy, dos réplicas, worker y PostgreSQL juntos.
2. Ajusta los límites de CPU y memoria a lo que tenga la máquina.
3. Expón los puertos 80 y 443 y apunta un subdominio gratuito a la IP.
4. Documenta honestamente la diferencia con el diseño (un servidor en lugar de dos) en la «arquitectura implementada» y en la presentación.

## Qué decir si usas el plan B
«El diseño prevé dos servidores de Oracle. En esta entrega se desplegó en [plataforma] por [motivo], con la misma imagen y el mismo Compose; la distribución en dos servidores queda documentada y reproducible.»
