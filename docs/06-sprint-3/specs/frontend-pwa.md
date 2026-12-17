# Especificación: frontend (PWA)

La opción Caddy de esta especificación corresponde al objetivo de despliegue Oracle. La demo pública actual sirve la PWA desde Vercel y se documenta en `documentacion-y-repositorio.md`; no presentar Caddy como activo en B3.

Cliente web mínimo para demostrar el flujo central: registrarse, iniciar sesión, registrar una mascota, reportarla como perdida y consultar el estado público. Se sirve desde el mismo dominio que la API.

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-FRO-01 | `/registro` crea la cuenta (`POST /auth/register`) y lleva a `/login`; muestra mensajes claros para 409 (correo ya registrado) y 422 (datos no válidos) |
| CA-FRO-02 | `/login` guarda el token de acceso en memoria y el de renovación en `sessionStorage`; un 401 muestra un mensaje genérico y un 429 pide esperar |
| CA-FRO-03 | Las rutas protegidas redirigen a `/login` sin sesión; ante un 401 se renueva el token una vez y se reintenta la solicitud |
| CA-FRO-04 | `/mascotas` lista y crea mascotas (`GET` y `POST /pets`) y permite fijar la ubicación aproximada y el radio de 0,5 a 20 km (`PUT /owners/me/location`), con el botón «Usar mi ubicación» (API de geolocalización del navegador) |
| CA-FRO-05 | `/reportar` permite elegir una mascota, escribir una descripción y enviar la alerta (`POST /alerts` con `Idempotency-Key`); muestra el enlace público de la alerta y mensajes comprensibles para 403 y 422 |
| CA-FRO-06 | `/alerta/:id` es público (sin sesión): muestra el nombre de la mascota y el estado (`GET /alerts/{id}/status`) y un botón para compartir el enlace; con sesión, permite marcarla como avistada o encontrada (`PATCH`) |
| CA-FRO-07 | La aplicación es instalable: manifiesto con nombre, colores e íconos de 192 y 512 px, y service worker que guarda en caché la estructura de la aplicación |
| CA-FRO-08 | Es usable en móvil: diseño adaptable, elementos táctiles de 44 px o más, etiquetas en los campos y contraste suficiente |
| CA-FRO-09 | El código no contiene la dirección del servidor: las llamadas usan rutas relativas (`/api/v1/...`) y no se necesita CORS |
| CA-FRO-10 | Hay al menos 6 pruebas automáticas con su ID: cliente de la API (renovación de token), inicio de sesión, protección de rutas y validación del formulario de reporte |
| CA-FRO-11 | (Opcional) `/estado` muestra el estado de la API y la réplica que respondió (`X-Replica-Id`), para la demostración |

## Plan técnico
- **Carpeta:** `frontend/` (React, TypeScript, Vite, `vite-plugin-pwa`, `react-router-dom`, `vitest` y Testing Library).
- **Estructura:** `src/api/` (cliente `fetch` con renovación de token), `src/paginas/`, `src/componentes/`, `src/sesion/` (contexto de autenticación), `src/pruebas/`.
- **Compilación:** `npm run build` genera `frontend/dist`, que Caddy sirve desde `/srv/web`.
- **Diseño visual:** sencillo y coherente con el logotipo (verde); no hace falta más.

## Tareas técnicas
- [x] T-FRO-01 Crear el proyecto Vite con TypeScript, enrutador y configuración de PWA
- [x] T-FRO-02 Cliente de la API con renovación de token y manejo de errores en formato RFC 9457
- [x] T-FRO-03 Registro e inicio de sesión (CA-FRO-01, 02)
- [x] T-FRO-04 Rutas protegidas y contexto de sesión (CA-FRO-03)
- [x] T-FRO-05 Mascotas y ubicación (CA-FRO-04)
- [x] T-FRO-06 Reportar mascota perdida (CA-FRO-05)
- [x] T-FRO-07 Estado público de la alerta (CA-FRO-06)
- [x] T-FRO-08 Manifiesto, íconos y service worker (CA-FRO-07)
- [x] T-FRO-09 Pruebas con Vitest (CA-FRO-10)
- [x] T-FRO-10 Pantalla `/estado` opcional (CA-FRO-11)
