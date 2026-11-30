# Boilerplate Clean Architecture · RimayPet

Ejemplo ejecutable del **monolito modular con Clean Architecture** de RimayPet. Implementa el corte vertical del primer sprint: reportar una mascota perdida y avisar a los usuarios cercanos (módulos Perfiles, Alertas y Notificaciones, más el núcleo compartido con la bandeja de salida). Los módulos Identidad, Publicaciones y Mensajería tienen su estructura lista y se implementan en los siguientes sprints.

No necesita instalar dependencias: solo **Node.js 22.18 o superior** (ejecuta TypeScript directamente).

```bash
npm test          # 25 pruebas, incluidas las reglas de arquitectura
npm run demo      # reportar una mascota perdida y avisar a los usuarios cercanos
npm run api       # API en http://localhost:3000 (salud en /health/live)
```

## Estructura

```text
src/
├── modulos/
│   ├── identidad/ publicaciones/ mensajeria/     estructura lista (siguientes sprints)
│   └── perfiles/ alertas/ notificaciones/        implementados en este sprint
│       ├── dominio/          entidades, objetos de valor y reglas (no importa nada externo)
│       ├── aplicacion/       casos de uso y puertos
│       ├── presentacion/     controladores
│       ├── infraestructura/  adaptadores (aquí en memoria; PostgreSQL y Web Push en producción)
│       └── index.ts          fachada pública del módulo
├── compartido/eventos/       bandeja de salida, unidad de trabajo, despachador e idempotencia
├── pruebas/                  pruebas de dominio, casos de uso, eventos, flujo, API y arquitectura
├── composicion.ts            raíz de composición (único lugar que conoce las implementaciones)
├── api.ts · trabajador.ts    puntos de entrada de la API y del worker (mismo código, distinto comando)
└── demo.ts                   demostración por consola
```

## Reglas de arquitectura (las verifica `src/pruebas/arquitectura.pruebas.ts`)

| Regla | Enunciado |
|---|---|
| R2 | Un módulo solo usa a otro mediante su `index.ts` (fachada) |
| R3 | Las dependencias entre módulos siguen la matriz permitida y no forman ciclos |
| R4 | La Aplicación no depende de Infraestructura ni de Presentación |
| R6 | El Dominio solo importa archivos de su propio dominio |

## Estado

| Hecho | Pendiente |
|---|---|
| Dominio, casos de uso, controlador y rutas de Alertas; Perfiles mínimo; Notificaciones con consumidor idempotente; bandeja de salida atómica con despachador y reintentos; pruebas de arquitectura | Adaptadores de PostgreSQL y PostGIS, filtro JWT, caché con invalidación entre réplicas, Web Push real, módulos Identidad, Publicaciones y Mensajería |

Los adaptadores en memoria permiten verificar la arquitectura sin infraestructura.
