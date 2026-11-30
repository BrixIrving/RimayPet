# Restricciones

| ID | Restricción | Descripción |
|---|---|---|
| **RC01** | Infraestructura gratuita | El sistema se despliega solo con servicios de nivel gratuito: Oracle Cloud Free Tier (2 OCPU y 12 GB de memoria Arm en total), Cloudflare R2 (10 GB), GitHub Actions y software de código abierto. Los límites se verificaron el 23 de octubre de 2026 en la documentación oficial de cada proveedor. |
| **RC02** | Un solo desarrollador | El sistema debe poder construirse y mantenerse por una persona: una tecnología de punta a punta (TypeScript), un solo artefacto y despliegue simple. |
| **RC03** | API REST y WebSocket | La API es REST; la mensajería en tiempo real usa un canal WebSocket. |
| **RC04** | Autenticación centralizada | Todo acceso a la API pasa por un filtro de autenticación con JWT, antes de llegar a los módulos. |
| **RC05** | Dos servidores y contenedores | Todo se ejecuta en contenedores Docker, repartidos en los dos servidores gratuitos de Oracle. |
| **RC06** | Capacidad de 1000 usuarios concurrentes | La distribución de recursos debe permitir hasta 1000 usuarios concurrentes con réplicas, balanceador y caché, sin salir de los límites gratuitos. |
