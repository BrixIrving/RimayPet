# Actores de RimayPet

RimayPet es una red social para dueños de mascotas de Ayacucho que combina una comunidad cotidiana con una alerta geolocalizada para mascotas perdidas. Interactúan con el sistema dos actores humanos y dos sistemas externos.

```text
                           RIMAYPET
                               │
             ┌─────────────────┴─────────────────┐
             ↓                                   ↓
     Dueño de mascota                        Moderador

                       Sistemas externos
                               │
             ┌─────────────────┴─────────────────┐
             ↓                                   ↓
 Almacenamiento de medios         Servicio de notificaciones push
      (Cloudflare R2)                (Web Push del navegador)
```

| Actor | Tipo | ¿Qué necesita realizar? |
|---|---|---|
| **Dueño de mascota** | Humano | Registrarse, crear los perfiles de sus mascotas, fijar su ubicación y radio de alerta, publicar fotos y videos, seguir otras mascotas, conversar con otros dueños, reportar una mascota perdida y recibir alertas cercanas. |
| **Moderador** | Humano | Revisar el contenido reportado por la comunidad, suspender cuentas que incumplan las normas, consultar reportes de actividad y dejar registro de sus acciones. |
| **Miembro de la comunidad** | Humano (dueño o visitante) | Reportar un avistamiento de una mascota perdida y consultar el estado de una búsqueda mediante un enlace público, incluso sin iniciar sesión. |
| **Almacenamiento de medios (Cloudflare R2)** | Sistema externo | Guardar y servir las fotos y videos que suben los usuarios, de forma directa y sin pasar por los servidores propios. |
| **Servicio de notificaciones push (Web Push)** | Sistema externo | Entregar al dispositivo del usuario las alertas y avisos generados por la plataforma. |
