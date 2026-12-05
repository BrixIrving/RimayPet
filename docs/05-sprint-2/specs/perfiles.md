# Especificación: Perfiles (HU01, HU15)

Dueños, mascotas, ubicación aproximada y radio de alerta. Depende de Identidad solo por eventos (`UsuarioRegistrado`).

## Criterios de aceptación
| ID | Criterio |
|---|---|
| CA-PER-01 | `POST /pets` crea una mascota del usuario autenticado con nombre y especie (201) |
| CA-PER-02 | Un usuario solo ve y modifica sus mascotas; el acceso a una ajena responde 403 o 404 |
| CA-PER-03 | `PUT /owners/me/location` guarda ubicación aproximada y radio de 0,5 a 20 km; fuera de rango responde 422 |
| CA-PER-04 | La ubicación se guarda con coordenadas redondeadas a 3 decimales |
| CA-PER-05 | `destinatariosEnRadio(lat, lon, radio)` devuelve solo usuarios con alertas activas dentro del menor radio entre el del reporte y el del usuario |
| CA-PER-06 | La consulta por radio usa el índice espacial (el plan de `EXPLAIN` incluye un recorrido por índice) |
| CA-PER-07 | Al recibir `UsuarioRegistrado` se crea el perfil de dueño de forma idempotente |

## Plan técnico
- Reutilizar y completar el código existente: entidades `Propietario`, `Mascota`, `RadioAlerta`.
- **Datos** (`perfiles`): `propietarios(id, nombre, ubicacion geography(Point,4326), radio_km, alertas_activas)` con índice GiST; `mascotas(id, id_propietario, nombre, especie, raza, edad)`.
- Consulta por radio con `ST_DWithin(ubicacion, ST_MakePoint(lon,lat)::geography, radio_m)`.
- Fachada: `obtenerMascota`, `obtenerPropietario`, `destinatariosEnRadio`, `crearPropietario`.

## Tareas técnicas
- [x] T-PER-01 Migración `perfiles` con PostGIS e índice GiST
- [x] T-PER-02 Repositorio `pg` y pruebas de integración (CA-PER-05, 06)
- [x] T-PER-03 Casos de uso y rutas `/pets` y `/owners/me/location` (CA-PER-01 a 04)
- [x] T-PER-04 Consumidor de `UsuarioRegistrado` idempotente (CA-PER-07)
- [x] T-PER-05 Pruebas de contrato y actualización de `openapi.yaml`

> `CA-PER-01` a `CA-PER-06` pasaron con pruebas HTTP, de dominio y PostgreSQL/PostGIS; `CA-PER-07` pasó con entrega duplicada de `UsuarioRegistrado`. El contrato de rutas pasó y OpenAPI fue validado con Redocly.
