# C4 · Nivel 3: diagrama de componentes (API)

Muestra los componentes internos del contenedor **API**. Cada réplica ejecuta el mismo conjunto de componentes.

![Diagrama de componentes](../../img/nivel3-componentes.png)

| Componente | Responsabilidad |
|---|---|
| Filtro JWT y límite de tasa | Autentica y limita antes de llegar a los módulos |
| Controladores REST y WebSocket | Un controlador por módulo |
| Identidad | Registro, sesión, tokens, roles y suspensión |
| Perfiles | Dueños, mascotas, ubicación aproximada y radio de alerta |
| Publicaciones | Publicaciones, medios, seguimientos y feed |
| Mensajería | Conversaciones y mensajes en tiempo real |
| Alertas | Reportes de mascota perdida, avistamientos y estado |
| Notificaciones | Entrega de alertas y avisos |
| Núcleo compartido | Bandeja de salida, unidad de trabajo, caché, configuración y registros |

**Dependencias:** Perfiles depende de Identidad; Publicaciones, Mensajería, Alertas y Notificaciones dependen de Perfiles. La prueba de arquitectura verifica la matriz.

**Trazabilidad:** Alertas ← RF05, RF06 ← HU04, HU16, HU17; Notificaciones ← RF06, RF11 ← HU05, HU14.
