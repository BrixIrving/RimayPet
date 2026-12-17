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

## Opción seleccionada: B3 con Vercel, Railway, Neon y Cloudflare R2

La primera puesta en línea usa la PWA en Vercel, API y worker (la misma imagen, con comandos distintos) en Railway, PostgreSQL/PostGIS en Neon y medios en Cloudflare R2. GitHub conserva el repositorio y los flujos de CI/CD. La PWA enruta `/api/v1/*` y `/health/*` al dominio Railway mediante rewrites de Vercel, así que el navegador conserva un origen y no requiere CORS. Se usan los dominios gratuitos de Vercel y Railway, sin comprar dominio.

Límites gratuitos revisados el 17-12-2026: Railway Free da $5 mensuales de uso, tres servicios y suspende al agotar el crédito; Neon Free da 100 CU-horas y 1 GB por proyecto; R2 incluye 10 GB-mes, un millón de operaciones A y diez millones B sin cobro por egreso. Vercel Hobby entrega hosting estático gratis y dominio `vercel.app`. El worker activo consulta cada segundo, mantiene el cómputo despierto y puede agotar los créditos de Railway y las horas gratuitas de Neon, por lo que la demo es de costo cero solo mientras se mantenga dentro de las cuotas. No hay garantía de disponibilidad durante todo el mes. Fuentes: [Railway Free](https://docs.railway.com/pricing/free-plan), [Neon](https://neon.com/pricing), [extensiones Neon/PostGIS](https://neon.com/docs/extensions/pg-extensions), [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/), [Vercel Hobby](https://vercel.com/docs/plans/hobby).

Web Push real requiere configurar claves VAPID; con `PUSH_SIMULADO=true`, el worker procesa los eventos y registra la entrega simulada. El acceso público a medios de R2 debe limitarse a objetos públicos o entregarse con URL firmadas.

Pasos reproducibles y variables: [Despliegue B3: Vercel + Railway + Neon + R2](DESPLIEGUE-B3-RAILWAY-VERCEL.md). La publicación requiere que el operador inicie sesión en las plataformas, aprovisione los servicios y configure los secretos.

## Cómo adaptar el proyecto al plan B
1. Para B1/B2, elige una sola máquina: `docker-compose.yml` ya levanta Caddy, dos réplicas, worker y PostgreSQL juntos. Para B3 aplica el procedimiento enlazado arriba.
2. Ajusta los límites de CPU y memoria a lo que tenga la máquina.
3. Expón los puertos 80 y 443 y apunta un subdominio gratuito a la IP.
4. Documenta honestamente la diferencia con el diseño (un servidor en lugar de dos) en la «arquitectura implementada» y en la presentación.

## Qué decir si usas el plan B
«El diseño prevé dos servidores de Oracle. Para esta entrega se eligió B3 con Vercel, Railway, Neon y Cloudflare R2 por la falta de capacidad Oracle y para mantener costo cero dentro de los niveles gratuitos. La API y el worker siguen usando el mismo monolito modular. La topología distribuida y sus límites gratuitos quedan documentados; sus cuotas pueden suspender o limitar la demo.»
