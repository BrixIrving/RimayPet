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

## Opción seleccionada: B3 con Vercel, Render, Neon, Cloudflare R2 y GitHub Actions

La ruta elegida usa Vercel para la PWA, Render para la API, Neon para PostgreSQL/PostGIS, R2 para medios y GitHub Actions para ejecutar el worker como tarea única cada cinco minutos. La entrega de notificaciones puede retrasarse y la API gratuita de Render puede dormir. La PWA enruta `/api/v1/*` y `/health/*` al dominio Render mediante rewrites, conservando el mismo origen en el navegador. No se habilita facturación de pago; los límites gratuitos de cada proveedor se deben comprobar antes de crear recursos.

La cuenta Railway mostró el bloqueo «Free trial already used» y no se inició ningún upgrade. Esta ruta usa la URL `*.onrender.com`, el dominio `*.vercel.app` y no requiere comprar dominio. Los planes pueden cambiar; las cuotas y elegibilidad para uso académico deben validarse directamente en Render, Neon, R2, Vercel y GitHub al desplegar.

Web Push real requiere configurar claves VAPID; con `PUSH_SIMULADO=true`, el worker procesa los eventos y registra la entrega simulada. El acceso público a medios de R2 debe limitarse a objetos públicos o entregarse con URL firmadas.

Pasos reproducibles y variables: [Despliegue B3: Vercel + Render + Neon + R2](DESPLIEGUE-B3-RENDER-VERCEL.md). El despliegue requiere que el operador conecte GitHub, aprovisione los servicios y configure los secretos.

## Cómo adaptar el proyecto al plan B
1. Para B1/B2, elige una sola máquina: `docker-compose.yml` ya levanta Caddy, dos réplicas, worker y PostgreSQL juntos. Para B3 aplica el procedimiento enlazado arriba.
2. Ajusta los límites de CPU y memoria a lo que tenga la máquina.
3. Expón los puertos 80 y 443 y apunta un subdominio gratuito a la IP.
4. Documenta honestamente la diferencia con el diseño (un servidor en lugar de dos) en la «arquitectura implementada» y en la presentación.

## Qué decir si usas el plan B
«El diseño prevé dos servidores de Oracle. Para esta demo se eligió B3 con Vercel, Render, Neon y Cloudflare R2. La API corre en Render y GitHub Actions ejecuta el worker con una demora programada; el nivel gratuito puede dormir y no ofrece disponibilidad continua. No se habilitó facturación de pago.»
