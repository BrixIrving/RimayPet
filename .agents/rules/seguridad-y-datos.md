# Reglas de seguridad y datos

- **Contraseñas:** Argon2id con la biblioteca `argon2`; no registrar contraseñas ni hashes en logs; mensaje de error igual para correo inexistente y contraseña incorrecta.
- **Tokens:** JWT RS256 de 15 minutos firmado con `jose`; la clave privada solo la usa Identidad y las réplicas verifican con la clave pública. Token de renovación opaco de 7 días, guardado como hash y rotado en cada uso; reutilizar uno ya rotado revoca toda su familia.
- **Variables de entorno:** `DATABASE_URL`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `PORT`. Nunca se versionan; se entrega un `.env.example` sin valores reales.
- **SQL:** solo consultas parametrizadas; migraciones versionadas y ordenadas en `migrations/`, aplicadas al iniciar.
- **Autorización:** además de autenticar, cada caso de uso comprueba que el recurso pertenece al usuario.
- **Entrada:** validar con esquemas (`zod`) en la capa de Presentación antes de llamar al caso de uso.
- **Ubicación:** guardar solo una ubicación aproximada (coordenadas redondeadas a 3 decimales) y solo con consentimiento; no registrar coordenadas exactas en logs.
- **Límite de tasa:** más estricto en inicio de sesión y en creación de alertas.
- **Pool de conexiones:** 20 por réplica; `max_connections` de PostgreSQL en 100.
- **Cabeceras:** `Strict-Transport-Security`, `X-Content-Type-Options` y CORS restringido al origen de la PWA.
