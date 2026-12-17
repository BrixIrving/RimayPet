# Evidencias del Sprint 3

Registro de lo observado y de lo pendiente. Los valores no disponibles en consola se conservan como `[COMPLETAR]`; un health check no se considera prueba del flujo de alertas.

## Plataforma de despliegue

| Dato | Valor observado |
|---|---|
| Topología activa | B3: Vercel (PWA), Render (API), Neon (PostgreSQL/PostGIS), Cloudflare R2 (medios), GitHub Actions (worker) |
| URL pública PWA | `https://rimay-pet.vercel.app` |
| URL pública API | `https://rimaypet-api.onrender.com` |
| Región y plan de Vercel | [COMPLETAR] |
| Región, plan, instancias y recursos de Render | [COMPLETAR] |
| Región, versión, plan y tamaño de Neon | [COMPLETAR] |
| Región y cuota de R2 | [COMPLETAR] |
| Cuotas y ejecución programada de Actions observadas en consola | [COMPLETAR] |
| Dominio, fecha y commit exactos del deployment actualmente servido | [COMPLETAR] |

## Evidencia registrada

| Evidencia | Resultado | Archivo o enlace |
|---|---|---|
| Solicitudes GET a PWA, health y Swagger | HTTP 200 en cinco rutas, observado el 2026-12-17T20:25:03Z | [verificacion-lectura.txt](evidencias/verificacion-lectura.txt) |
| CI backend y PWA | Run 47, commit `cebb8bd2bf6f07cbb9923d1731c93f5d28861cf3`, éxito | [GitHub Actions](https://github.com/BrixIrving/RimayPet/actions/runs/50148101698) |
| Worker programado | Run 4, cron, éxito; no demuestra que procesara una alerta concreta | [GitHub Actions](https://github.com/BrixIrving/RimayPet/actions/runs/50141152206) |
| Visibilidad del repositorio | Público en la consulta del 2026-12-17; no se requiere compartirlo como repositorio privado | [Repositorio](https://github.com/BrixIrving/RimayPet) |

## Evidencias pendientes

| Evidencia | Archivo previsto | Estado |
|---|---|---|
| Captura de la PWA con HTTPS | `evidencias/https.png` | [COMPLETAR] |
| Captura de instalación de la PWA | `evidencias/pwa.png` | [COMPLETAR] |
| Salida de `verificar-despliegue.sh` | `evidencias/verificacion.txt` | No ejecutado: crea datos en el destino y requiere autorización |
| Flujo completo de alerta y procesamiento observable | `evidencias/flujo-alerta.png` y `evidencias/worker.log` | [COMPLETAR] |
| `docker compose ps` en dos servidores | `evidencias/compose-ps.txt` | No aplica a la topología B3 activa |
| Dos respuestas con `X-Replica-Id` distinto | `evidencias/replicas.txt` | No aplica a la topología B3 activa |
| Simulacro Oracle y rollback | `evidencias/rollback.txt` | No ejecutado; ruta Oracle opcional |
| Captura de repositorio compartido | `evidencias/compartido.png` | Repositorio público; no aplica el requisito condicional de privado |

## Integración: flujo extremo a extremo

| Paso | Resultado esperado | Resultado observado |
|---|---|---|
| PWA pública y HTTPS | Carga con HTTPS | GET respondió 200; captura visual [COMPLETAR] |
| Inicio de sesión y cuenta | Token emitido y cuenta usable | [COMPLETAR] |
| Crear mascota y ubicación | Operación completada | [COMPLETAR] |
| Reportar alerta y abrir estado público | Alerta persistida y visible sin sesión | [COMPLETAR] |
| Worker procesa el evento | Ejecución observa el evento | Job programado exitoso; evento concreto [COMPLETAR] |
| Entrega de notificación | Canal configurado | Push simulado; no afirmar entrega Web Push real |

## Observaciones

- No hay evidencia de región, cuotas o recursos de proveedor en los archivos disponibles; deben completarse desde las consolas.
- No se ejecutó el script que escribe datos en producción ni se afirmó el flujo extremo a extremo.
- La arquitectura Oracle de dos servidores es una alternativa condicional y no debe mezclarse con los datos del despliegue B3.
