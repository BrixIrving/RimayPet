# C4 · Nivel 1: diagrama de contexto del sistema

RimayPet conecta a dueños de mascotas con funciones sociales y alertas geolocalizadas. El diagrama muestra los actores y la integración externa de medios que forma parte del sistema.

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    PetOwner["Dueño de mascota"]
    RimayPet["RimayPet"]
    R2["Cloudflare R2"]

    PetOwner -->|"usa la red social y las alertas"| RimayPet
    RimayPet -->|"almacena y consulta medios"| R2
```

| Elemento | Tipo | Descripción |
|---|---|---|
| Dueño de mascota | Persona | Crea perfiles, publica, conversa, reporta mascotas perdidas y recibe avisos |
| Moderador | Persona | Revisa contenido reportado y suspende cuentas en la versión 1.1 |
| RimayPet | Sistema de software | Red social con alertas geolocalizadas para mascotas perdidas |
| Cloudflare R2 | Servicio externo | Almacenamiento de imágenes y videos |

La demo se entrega mediante Vercel y Render, persiste en Neon y ejecuta el worker programado en GitHub Actions. Estos proveedores describen el despliegue y se detallan en el nivel 2. El canal push está en modo simulado; no se representa como integración externa activa.

**Trazabilidad:** dueño de mascota (HU01 a HU05, HU07 a HU22), moderador (HU06, HU23 a HU25), medios (RF01, RF02) y notificaciones simuladas (RF06, RF11).

**Imagen PNG/SVG pendiente de redibujado:** quitar el servicio push externo y reflejar Cloudflare R2 como almacenamiento de medios.
