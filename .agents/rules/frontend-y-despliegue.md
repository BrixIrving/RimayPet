# Reglas del Sprint 3: frontend y despliegue

Estas reglas se suman a `AGENTS.md` y a las demás reglas de `.agents/rules/`.

## Frontend
- Carpeta `frontend/` en la raíz del repositorio (no dentro del backend). React con TypeScript y Vite; PWA con `vite-plugin-pwa`.
- Se sirve desde el mismo dominio que la API (Caddy): las llamadas van a rutas relativas `/api/v1/...` y el WebSocket a `/ws`. **No se configura CORS ni se escribe la dirección del servidor en el código.**
- El frontend solo conoce el contrato de `tecnologia/boilerplate-clean-architecture/openapi.yaml`. Si falta algo en la API, se propone el cambio; no se inventan rutas.
- Pantallas mínimas: registro e inicio de sesión, mis mascotas, reportar una mascota perdida, estado público de una alerta. Español claro, accesible y usable en móvil.
- Token de acceso en memoria; token de renovación en `sessionStorage` (decisión documentada, con su riesgo). Nunca registrar tokens en consola.
- Dependencias nuevas: solo `react`, `react-dom`, `react-router-dom`, `vite`, `vite-plugin-pwa`, `vitest` y `@testing-library/*`. Cualquier otra requiere preguntar.

## Despliegue
- Los archivos de despliegue ya existen en `tecnologia/boilerplate-clean-architecture/deploy/` (`compose.server-a.yml`, `compose.server-b.yml`, `Caddyfile.production`, `produccion.sh`, `OPERACION-PRODUCCION.md`) y el flujo `.github/workflows/produccion.yml`. **Se modifican, no se reescriben desde cero.**
- **No ejecutes comandos contra los servidores** (ssh, scp, `produccion.sh`, `docker` remoto) ni subas nada a producción. Esos pasos los ejecuta el usuario. Tampoco imprimas ni registres secretos.
- Ningún secreto, clave, IP pública ni archivo `.env` o `app.env` se versiona. Antes de cada commit, revisa con `git diff --staged` que no haya claves.
- Cada cambio del despliegue debe poder verificarse localmente con `docker compose` antes de probarse en los servidores.
- No declares que algo «funciona en producción» si no se ha verificado en los servidores reales: dilo explícitamente.

## Documentación
- Toda cifra o dato de infraestructura (proveedor, región, recursos, dominio) sale del entorno real, no de lo que dice el diseño. Si cambia, se corrige el documento.
