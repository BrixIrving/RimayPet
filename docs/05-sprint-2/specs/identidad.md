# Especificación: Identidad (HU07)

Registro, inicio y cierre de sesión seguros, tokens y filtro de autenticación. Módulo sin dependencias de otros módulos.

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-IDE-01 | `POST /auth/register` con correo único y contraseña de 10 caracteres o más crea la cuenta (201) y nunca devuelve el hash |
| CA-IDE-02 | Un correo ya registrado responde 409 |
| CA-IDE-03 | `POST /auth/login` correcto devuelve `accessToken` (JWT RS256, 15 min) y `refreshToken` opaco (7 días) |
| CA-IDE-04 | Credenciales inválidas responden 401 con el mismo mensaje para correo inexistente y contraseña incorrecta |
| CA-IDE-05 | `POST /auth/refresh` rota el token: el anterior queda revocado; reutilizar uno revocado responde 401 y revoca toda su familia |
| CA-IDE-06 | `POST /auth/logout` revoca el token de renovación |
| CA-IDE-07 | Más de 5 intentos de inicio de sesión en 15 minutos por correo e IP responden 429 |
| CA-IDE-08 | Toda ruta protegida sin token, con token vencido o con firma inválida responde 401 (escenario EQ-07) |
| CA-IDE-09 | Al registrarse se publica el evento `UsuarioRegistrado` en la bandeja de salida, en la misma transacción |

## Plan técnico
- **Dominio:** `Usuario`, `CorreoElectronico`, `Contrasena` (reglas de longitud), errores.
- **Aplicación:** casos `RegistrarUsuario`, `IniciarSesion`, `RenovarToken`, `CerrarSesion`; puertos `RepositorioUsuarios`, `RepositorioTokensRenovacion`, `Hasheador`, `EmisorTokens`.
- **Infraestructura:** repositorios `pg`, `HasheadorArgon2id`, `EmisorTokensJose`.
- **Presentación:** `ControladorIdentidad`; filtro `autenticar` reutilizable por la API (verifica con la clave pública).
- **Datos** (`identidad`): `usuarios(id, correo único, hash, rol, creado_en)`, `tokens_renovacion(hash, familia, usuario_id, expira_en, revocado)`.
- **Eventos:** `UsuarioRegistrado` (consumido por Perfiles para crear el perfil de dueño).

## Tareas técnicas
- [x] T-IDE-01 Dominio y reglas con pruebas (CA-IDE-01, 02)
- [x] T-IDE-02 Casos de uso con adaptadores en memoria (CA-IDE-03 a 06)
- [x] T-IDE-03 Adaptadores Argon2id y jose
- [ ] T-IDE-04 Repositorios PostgreSQL y migración `identidad`
- [x] T-IDE-05 Controlador, rutas y esquemas `zod`
- [x] T-IDE-06 Filtro JWT y límite de tasa (CA-IDE-07, 08)
- [x] T-IDE-07 Evento `UsuarioRegistrado` y consumidor en Perfiles (CA-IDE-09)
- [ ] T-IDE-08 Pruebas de integración y contrato; actualizar `openapi.yaml`

> T-IDE-04 y T-IDE-08 quedan pendientes de ejecutar contra PostgreSQL real. Las pruebas de integración están en `src/pruebas/postgresql.pruebas.ts`; requieren `DATABASE_URL`.
