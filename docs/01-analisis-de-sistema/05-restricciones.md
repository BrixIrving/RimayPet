# Restricciones

| ID | Restricción | Descripción |
|---|---|---|
| **RC01** | Infraestructura de demo | La topología B3 usa Vercel, Render, Neon, Cloudflare R2 y GitHub Actions. Planes, cuotas y elegibilidad reales: **[COMPLETAR]**. La cifra Oracle de 2 OCPU y 12 GB es un supuesto del diseño inicial, no un límite de consola verificado ni un dato de producción. |
| **RC02** | Un solo desarrollador | El sistema debe poder construirse y mantenerse por una persona: una tecnología de punta a punta (TypeScript), un solo artefacto y despliegue simple. |
| **RC03** | API REST y WebSocket | La API es REST; la mensajería en tiempo real usa un canal WebSocket. |
| **RC04** | Autenticación centralizada | Todo acceso a la API pasa por un filtro de autenticación con JWT, antes de llegar a los módulos. |
| **RC05** | Despliegue en contenedores | El diseño inicial prevé contenedores Docker en dos servidores Oracle; la demo actualmente desplegada usa servicios gestionados B3 y no acredita esa topología Oracle. |
| **RC06** | Capacidad de 1000 usuarios concurrentes | Es un objetivo de diseño que debe validarse con una prueba de carga en el entorno acordado; no se afirma como capacidad medida de la demo B3. |
