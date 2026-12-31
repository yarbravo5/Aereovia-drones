# Hoja de Ruta — Plataforma Aereovía

Fases del desarrollo, con objetivo, módulos, funcionalidades, dependencias y
criterios de aceptación. **Fase 4 completada; la siguiente es la Fase 5.**

## FASE 1 — Arquitectura y prototipo visual ✅ (completada)

- **Objetivo:** establecer la base arquitectónica del monorepo y un prototipo
  navegable que represente el producto.
- **Módulos:** todos (estructura); ninguno con lógica real.
- **Funcionalidades:** navegación completa (9 pantallas), datos demo, simulación
  visual con interpolación, planificación demo con compatibilidad de aeronaves.
- **Dependencias:** ninguna (fase inicial).
- **Criterios de aceptación:**
  - [x] Monorepo con frontend y backend organizados.
  - [x] Frontend compila sin errores de TypeScript y arranca.
  - [x] Backend arranca, expone `/api/v1/health` y documentación OpenAPI.
  - [x] Módulos no implementados responden 501 honestos.
  - [x] Documentación de arquitectura, ER y guía de desarrollo.

## FASE 2 — Base de datos y autenticación ✅ (completada)

- **Objetivo:** persistencia real con PostgreSQL y control de acceso JWT.
- **Módulos:** `auth`, `users`, `database`, `common`.
- **Funcionalidades:** esquema inicial (migraciones Alembic), usuarios/roles,
  login con JWT, protección de endpoints, seeds demo idempotentes.
- **Dependencias:** Fase 1; PostgreSQL 16 disponible.
- **Criterios de aceptación:** login devuelve token; endpoints protegidos
  rechazan sin token; migraciones reproducibles en entorno limpio.

## FASE 3 — Inventarios y medicamentos ✅ (completada)

- **Objetivo:** CRUD real de medicamentos e inventarios.
- **Módulos:** `inventory`, `domain/rules`.
- **Funcionalidades:** CRUD de medicamentos, niveles de stock, movimientos de
  inventario, alertas por stock mínimo, búsqueda y filtros en API.
- **Dependencias:** Fase 2.
- **Criterios:** alta/baja/modificación persistidas; movimientos auditan cada
  cambio; alertas calculadas por el backend.

## FASE 4 — Solicitudes de abastecimiento

- **Objetivo:** flujo completo de solicitudes con estados.
- **Módulos:** `requests`.
- **Funcionalidades:** crear solicitudes con ítems, transiciones de estado
  (pendiente → aprobada → en planificación → en transporte → recibida/cancelada),
  validación de permisos por rol, notificaciones básicas (diferidas).
- **Dependencias:** Fase 3 (validar existencia de medicamentos).
- **Criterios:** transiciones validadas en backend (no solo UI); historial
  consultable; auditoría de cambios.

## FASE 5 — Registro y selección de aeronaves

- **Objetivo:** gestión de la flota y reglas de selección.
- **Módulos:** `aircraft`, `domain/rules`.
- **Funcionalidades:** CRUD de aeronaves, estados (disponible/misión/mantenimiento),
  reglas de compatibilidad (carga vs capacidad, autonomía vs tiempo de vuelo).
- **Dependencias:** Fase 2.
- **Criterios:** reglas de selección unit-testeadas en `domain/rules`; la API
  recomienda aeronaves compatibles para una solicitud.

## FASE 6 — Planificación y cálculo de rutas

- **Objetivo:** cálculo y persistencia de rutas con estimaciones.
- **Módulos:** `routes`, `missions`, `domain/calculations`.
- **Funcionalidades:** rutas origen/destino, distancia Haversine (o PostGIS),
  tiempos y batería estimados, creación de misiones vinculadas a solicitudes.
- **Dependencias:** Fases 4 y 5.
- **Criterios:** misión creada valida carga y autonomía; estimaciones
  persistidas; cálculos cubiertos por tests.

## FASE 7 — Motor de simulación

- **Objetivo:** simulación de misiones en el backend con telemetría por WebSocket.
- **Módulos:** `simulation`, `domain/calculations`.
- **Funcionalidades:** sesiones de simulación (EjecucionSimulacion), tick de
  telemetría (RegistroSimulacion), WebSocket para el frontend, controles
  iniciar/pausar/reanudar/finalizar.
- **Dependencias:** Fase 6.
- **Criterios:** telemetría servida desde el backend (no solo interpolación
  local del navegador); la simulación queda registrada en base de datos.

## FASE 8 — Recepción de medicamentos

- **Objetivo:** cierre del ciclo logístico con actualización de inventarios.
- **Módulos:** `reception`, `inventory`.
- **Funcionalidades:** registrar recepción por misión, cantidades recibidas vs
  solicitadas, actualización automática de inventario destino, novedades.
- **Dependencias:** Fases 3 y 7.
- **Criterios:** la recepción genera movimientos de inventario auditables y
  actualiza indicadores.

## FASE 9 — Reportes e indicadores

- **Objetivo:** consolidar la operación en reportes.
- **Módulos:** `reports`.
- **Funcionalidades:** KPIs de solicitudes/misiones/inventario, filtros por fecha,
  exportación CSV/PDF, historial de misiones.
- **Dependencias:** Fases 4–8 (datos operativos).
- **Criterios:** indicadores calculados en SQL/ORM (no en el cliente);
  exportaciones descargables.

## FASE 10 — Pruebas y validación

- **Objetivo:** calidad y robustez de todo el sistema.
- **Módulos:** todos + `tests/` (raíz).
- **Funcionalidades:** unit tests (dominio), tests de integración (API + BD),
  E2E del frontend (Playwright), pruebas de carga básicas de la simulación.
- **Dependencias:** Fases 2–9.
- **Criterios:** cobertura ≥ 70 % en backend; E2E del flujo completo
  (solicitud → misión → simulación → recepción → reporte) en verde.
