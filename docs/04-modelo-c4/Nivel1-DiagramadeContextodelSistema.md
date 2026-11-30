# C4 · Nivel 1: diagrama de contexto del sistema

Muestra RimayPet en su entorno: quiénes lo usan y con qué sistemas externos se relaciona.

![Diagrama de contexto](../../img/nivel1-contexto.png)

| Elemento | Tipo | Descripción |
|---|---|---|
| Dueño de mascota | Persona | Crea perfiles, publica, conversa, reporta mascotas perdidas y recibe alertas |
| Moderador | Persona | Revisa contenido reportado y suspende cuentas (versión 1.1) |
| RimayPet | Sistema de software | Red social con alerta geolocalizada de mascotas perdidas |
| Almacenamiento de medios | Sistema externo | Cloudflare R2: fotos y videos |
| Servicio push | Sistema externo | Web Push del navegador |

**Trazabilidad:** dueño de mascota (HU01 a HU05, HU07 a HU22), moderador (HU06, HU23 a HU25), almacenamiento de medios (RF01, RF02) y servicio push (RF06, RF11).
