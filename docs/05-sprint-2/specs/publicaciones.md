# Especificación: Publicaciones y feed (HU02, HU10, HU11)

Publicaciones, seguimientos y feed con paginación y caché. Depende de Perfiles (fachada). Es la funcionalidad que justifica el análisis de caché y de consultas.

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-PUB-01 | `POST /media/upload-url` devuelve una URL firmada para subir a R2 con tipo y tamaño permitidos (en desarrollo, un adaptador local) |
| CA-PUB-02 | `POST /posts` publica texto y referencias a medios de una mascota del usuario (201) |
| CA-PUB-03 | `POST` y `DELETE /follows/{petId}` siguen y dejan de seguir una mascota |
| CA-PUB-04 | `GET /feed` devuelve las publicaciones de las mascotas seguidas, más recientes primero, con paginación por cursor (`created_at`, `id`) y sin duplicados |
| CA-PUB-05 | La paginación por cursor mantiene el tiempo de consulta estable en páginas profundas (a diferencia de `OFFSET`) |
| CA-PUB-06 | El feed se sirve desde caché en memoria (vencimiento de 30 s) y se invalida al publicar una mascota seguida, también en la otra réplica mediante `NOTIFY` |
| CA-PUB-07 | Acierto de caché del 70 % o más en la prueba de carga con el perfil normal (escenario EQ-02) |

## Plan técnico
- Dominio: `Publicacion`, `Seguimiento`, `Cursor`; puertos `RepositorioPublicaciones`, `AlmacenMedios`, `CacheFeed`.
- **Datos** (`publicaciones`): `publicaciones(id, id_mascota, texto, medios jsonb, creado_en)` con índice `(id_mascota, creado_en DESC, id DESC)`; `seguimientos(id_seguidor, id_mascota)` con clave primaria compuesta.
- Consulta del feed con paginación por conjunto de claves (`WHERE (creado_en, id) < ($1,$2) ORDER BY creado_en DESC, id DESC LIMIT $3`).
- Evento `PublicacionCreada` para invalidar cachés.

## Tareas técnicas
- [x] T-PUB-01 Migración `publicaciones` e índices
- [x] T-PUB-02 Repositorio `pg` y consulta paginada por cursor (CA-PUB-04, 05)
- [x] T-PUB-03 Casos de uso de publicar y seguir (CA-PUB-02, 03)
- [x] T-PUB-04 Adaptador de medios (R2 y local) (CA-PUB-01)
- [x] T-PUB-05 Caché cache-aside con invalidación local y por `NOTIFY` (CA-PUB-06)
- [x] T-PUB-06 Instrumentación de aciertos y tiempo de consulta (CA-PUB-05, 07)

> La instrumentación y la consulta por cursor están implementadas y probadas. La k6 progresiva local (2000 VU máximo) se ejecutó, pero los contadores de caché acumulados no tenían baseline y no determinan el hit rate de esta carga. `CA-PUB-07` (≥70 % en EQ-02) sigue sin verificar; repetir desde otra máquina con métricas antes/después.
