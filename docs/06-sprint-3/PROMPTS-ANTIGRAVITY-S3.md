# Prompts para Antigravity: Sprint 3

Antes de empezar, copia el contenido del kit a la raíz del repositorio. Pega **un prompt a la vez**, revisa el plan y los cambios, ejecuta tú las pruebas y haz un commit por tarea. **El agente no debe ejecutar comandos contra los servidores**: esos pasos son tuyos.

## F0. Revisión del estado actual
```
Lee AGENTS.md, .agents/rules/frontend-y-despliegue.md, docs/06-sprint-3/PLAN-SPRINT-3.md y las especificaciones de docs/06-sprint-3/specs/. Luego revisa el estado actual del repositorio (tecnologia/boilerplate-clean-architecture/deploy/, .github/workflows/, src/api.ts, openapi.yaml, docker-compose.yml) y entrégame una lista de brechas entre lo que existe y lo que piden las especificaciones, ordenada por prioridad. No cambies nada todavía.
```

## F1. Frontend (PWA)
```
Implementa docs/06-sprint-3/specs/frontend-pwa.md (T-FRO-01 a T-FRO-10) en la carpeta frontend/ de la raíz: React + TypeScript + Vite + vite-plugin-pwa + react-router-dom, con pruebas en Vitest y Testing Library.
- Las llamadas usan rutas relativas /api/v1 (sin dirección de servidor ni CORS). En desarrollo, configura el proxy de Vite hacia http://localhost:8080 (el Caddy del Compose local).
- Sigue exactamente el contrato de tecnologia/boilerplate-clean-architecture/openapi.yaml. Si falta algo, dímelo en vez de inventarlo.
- Token de acceso en memoria y de renovación en sessionStorage; renovación automática con un solo reintento.
- Textos en español, diseño para móvil, íconos de 192 y 512 px (usa img/RimayPet_logo_icono.png como base) y manifiesto.
Criterio de terminado: `npm run build` y `npm test` en verde dentro de frontend/, y las pantallas funcionan contra el entorno local (`docker compose up`). Muéstrame la salida real y qué probaste a mano.
```

## F2. Integración con Caddy y cabecera de réplica
```
Implementa T-INT-01 a T-INT-03 de docs/06-sprint-3/specs/integracion-despliegue.md modificando (no reescribiendo) los archivos existentes:
1. deploy/Caddyfile.production: rutas /api/*, /ws, /docs*, /health/* hacia las réplicas (con la configuración de balanceo actual), /metrics bloqueado, y el resto servido desde /srv/web con try_files {path} /index.html.
2. deploy/compose.server-a.yml: volumen de solo lectura para la PWA en el servicio de Caddy.
3. La API responde con la cabecera X-Replica-Id usando REPLICA_ID (con prueba en Jest) y OpenAPI documenta la cabecera.
4. Haz lo mismo en el Caddyfile del entorno local para poder probar todo con docker compose.
Verifica localmente con docker compose y dime exactamente qué comprobaste (por ejemplo, que dos solicitudes seguidas devuelven X-Replica-Id distintos).
```

## F3. Ajustes de producción
```
Implementa T-INT-04 y T-INT-05: en deploy/compose.server-b.yml hace BACKUP_MODE parametrizable (`${BACKUP_MODE:-oci}`) sin romper el comportamiento actual, y haz que deploy/produccion.sh copie frontend/dist al servidor A (/opt/rimaypet/web) antes de recargar Caddy.
Revisa además que app.env no sea necesario con valores distintos de los documentados en deploy/OPERACION-PRODUCCION.md y deploy/app.env.servidor-*.example. No ejecutes nada contra servidores.
Actualiza deploy/OPERACION-PRODUCCION.md con los cambios.
```

## F4. Flujo de GitHub Actions
```
Implementa T-INT-06: modifica .github/workflows/produccion.yml para que (1) compile y pruebe frontend/, (2) pase frontend/dist al paso de despliegue como artefacto, y (3) mantenga el orden actual: publicar imagen para Arm, desplegar B, luego A, prueba de humo y regreso a la versión anterior si falla. Agrega también un trabajo en el flujo de integración continua (ci.yml) que construya la PWA y ejecute sus pruebas.
No cambies los nombres de los secretos y variables ya definidos. Valida la sintaxis de los YAML y explícame qué solo puede comprobarse ejecutándolo en GitHub.
```

## F5. Datos para la demostración
```
Revisa scripts/preparar-demo.mjs (viene en el kit) y adáptalo si hace falta: debe usar únicamente la API pública, ser idempotente (409 al registrar un usuario ya existente no es error) y mostrar un resumen. Agrega el script al README con su uso:
  node scripts/preparar-demo.mjs https://mi-dominio
No guardes contraseñas en el repositorio: léelas de variables de entorno DEMO_CLAVE.
```

## F6. Documentación técnica
```
Implementa docs/06-sprint-3/specs/documentacion-y-repositorio.md (T-DOC-01 a T-DOC-07), tomando como guía docs/06-sprint-3/ACTUALIZACION-DOCUMENTACION.md.
- Escribe docs/06-sprint-3/ARQUITECTURA-IMPLEMENTADA.md y PROCEDIMIENTO-DESPLIEGUE.md con los datos que yo te dé; si un dato real falta (dominio, región, recursos), déjalo marcado como [COMPLETAR] y no lo inventes.
- Actualiza los .md de docs/04-modelo-c4/. Regenerar los PNG y SVG de los diagramas me lo devuelves como lista de cambios a dibujar si no puedes generarlos.
- Actualiza el README raíz.
```

## F7. Revisión final del repositorio
```
Haz una revisión de seguridad y limpieza del repositorio antes de compartirlo:
1. Busca secretos (claves privadas, tokens, contraseñas, archivos .env y app.env) en los archivos versionados y en el historial reciente.
2. Verifica que .gitignore excluye node_modules, coverage, salida-secretos y .env.
3. Lista los archivos versionados que pesen más de 1 MB.
4. Comprueba que todos los enlaces de los .md existen.
Entrégame solo hallazgos reales con su ubicación; no modifiques el historial de Git sin preguntarme.
```
