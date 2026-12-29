# Módulos Funcionales y Requerimientos

Catálogo de módulos de la plataforma y las funcionalidades que cada uno debe
exponer. Estado: **Fase 1 (prototipo)** — las pantallas existen con datos demo;
la lógica de negocio real se implementa según el roadmap.

## auth — Autenticación

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Login con usuario/contraseña y emisión de JWT | Alta | 2 |
| Refresco de token | Media | 2 |
| Cierre de sesión | Baja | 2 |
| Protección de endpoints por rol | Alta | 2 |

## users — Usuarios y roles

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| CRUD de usuarios (admin) | Alta | 2 |
| Gestión de roles y permisos | Alta | 2 |
| Activación/desactivación de cuentas | Media | 2 |

## inventory — Inventario y medicamentos

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Registrar medicamentos (código, presentación, peso unitario, vencimiento) | Alta | 3 |
| Niveles de stock por ubicación con mínimo de alerta | Alta | 3 |
| Movimientos de inventario (entrada/salida/ajuste) con auditoría | Alta | 3 |
| Búsqueda y filtros (categoría, estado, texto) | Alta | 3 |
| Vista de detalle con historial de movimientos | Media | 3 |

## requests — Solicitudes de abastecimiento

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Crear solicitud con ítems y cantidades | Alta | 4 |
| Flujo de estados (pendiente → aprobada → planificación → transporte → recibida/cancelada) | Alta | 4 |
| Validación de disponibilidad de medicamentos | Alta | 4 |
| Prioridades y notas | Media | 4 |
| Notificaciones de cambio de estado | Media | 4 |

## aircraft — Aeronaves no tripuladas

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Registro de aeronaves (modelo, tipo, velocidad, autonomía, carga, batería) | Alta | 5 |
| Estados de disponibilidad (disponible/en misión/mantenimiento) | Alta | 5 |
| Selección de aeronaves según capacidad y autonomía | Alta | 5 |
| Historial de mantenimiento | Baja | 5+ |

## routes — Planificación de rutas

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Configuración de ubicaciones origen/destino (coordenadas verificadas) | Alta | 6 |
| Cálculo de distancia geométrica (Haversine; PostGIS opcional) | Alta | 6 |
| Tiempo estimado y consumo de batería por aeronave | Alta | 6 |
| Resumen de carga vs capacidad | Alta | 6 |
| Rutas autorizadas/corredores (futuro, fuera del alcance simulado actual) | Baja | — |

## missions — Misiones

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Crear misión vinculada a solicitud, aeronave y ruta | Alta | 6 |
| Estados (planificada/en curso/completada/cancelada) | Alta | 6 |
| Consulta de detalle y línea de tiempo | Media | 6 |
| Historial de misiones | Media | 9 |

## simulation — Motor de simulación

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Sesiones de simulación por misión (iniciar/pausar/reanudar/finalizar) | Alta | 7 |
| Telemetría simulada (posición, batería, velocidad, tiempos) | Alta | 7 |
| Transmisión por WebSocket | Alta | 7 |
| Registro persistente de telemetría | Media | 7 |
| **Restricción:** sin conexión a drones físicos | Obligatoria | siempre |

## reception — Recepción de medicamentos

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| Registrar recepción de una misión | Alta | 8 |
| Cantidades recibidas vs solicitadas con novedades | Alta | 8 |
| Actualización automática del inventario destino | Alta | 8 |

## reports — Reportes e indicadores

| Funcionalidad | Prioridad | Fase |
|---|---|---|
| KPIs: solicitudes, misiones, distancias, tiempos | Alta | 9 |
| Indicadores de inventario (niveles, alertas) | Alta | 9 |
| Filtros por rango de fechas | Media | 9 |
| Exportación CSV/PDF | Media | 9 |

## Requerimientos no funcionales

- **Simulación exclusiva:** ningún componente se conecta a drones reales.
- **Seguridad:** credenciales solo por variables de entorno; JWT; CORS acotado.
- **Trazabilidad:** auditoría de acciones relevantes (entidad Auditoria).
- **Responsive:** interfaz utilizable en escritorio y tablet.
- **Mantenibilidad:** monolito modular con dominio framework-agnostic.