# Arquitectura del Sistema — Plataforma Aereovía

> Prototipo — Fase 1 (arquitectura y visual). Este documento describe la arquitectura
> implementada y las decisiones técnicas del proyecto.

## 1. Visión general

La plataforma **Aereovía** es una aplicación web para la gestión, planificación y
monitoreo de **escenarios simulados** de abastecimiento de medicamentos mediante
aeronaves no tripuladas (drones), desde un punto de almacenamiento de origen hacia el
**Hospital de Nazareth** (vereda Nazareth, localidad de Sumapaz, Bogotá D.C.).

**Restricción fundamental:** la plataforma es exclusivamente de simulación. No se
conecta con drones físicos, controladores de vuelo ni sistemas reales de navegación.

## 2. Estilo arquitectónico: Monorepo + Monolito modular

### 2.1 Monorepo

Un único repositorio contiene frontend, backend, base de datos (migraciones/seeds),
documentación e infraestructura. Ventajas para un proyecto universitario:

- Visión unificada del proyecto y versionado sincronizado.
- Pull requests que cruzan capas (API + UI) sin repositorios espejo.
- Un solo pipeline de CI/CD en el futuro.

### 2.2 Monolito modular

El backend es **una sola aplicación FastAPI** organizada por módulos funcionales con
fronteras internas claras:

```
backend/app/
├── core/        → configuración, seguridad (transversal)
├── database/    → engine, sesión y Base ORM (transversal)
├── common/      → esquemas y utilidades compartidas
├── domain/      → reglas de negocio y cálculos (agnóstico del framework)
├── modules/     → módulos funcionales (auth, inventory, aircraft, …)
└── api/v1/      → composición de routers (capa de exposición)
```

Justificación frente a microservicios:

- El dominio es acotado y el equipo es pequeño (proyecto académico).
- Un solo despliegue simplifica la operación y el presupuesto de infraestructura.
- La separación por módulos permite extraerlos a servicios en el futuro si la escala
  lo exige (fronteras ya definidas).

## 3. Separación frontend / backend

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | UI, estado de demostración, mapas, simulación visual |
| Backend | Python + FastAPI + Pydantic | API REST, validación de contratos, lógica de negocio |
| Base de datos | PostgreSQL (+PostGIS opcional) | Persistencia relacional compartida |
| Infraestructura | Docker + Docker Compose | Entorno reproducible local |

Comunicación:

- **REST** bajo el prefijo `/api/v1` (versionado semántico de la API).
- **WebSockets** (futuro, Fase 7) para transmisión de telemetría de simulación.

## 4. Capas del sistema

1. **Capa de exposición (API):** routers FastAPI por módulo. Valida con Pydantic,
   no contiene lógica de negocio.
2. **Capa de servicio (módulos):** orquesta casos de uso por módulo (a implementar
   en fases posteriores). Estructura prevista por módulo:
   `router.py` (endpoints) · `schemas.py` (contratos) · `models.py` (ORM) ·
   `repository.py` (acceso a datos) · `service.py` (casos de uso).
3. **Capa de dominio:** `app/domain/` — reglas de negocio y cálculos puros
   (Haversine, estimaciones de batería) sin dependencias del framework. Reutilizable
   por la API y por el motor de simulación.
4. **Capa de datos:** SQLAlchemy 2.0 + Alembic sobre PostgreSQL.

## 5. Arquitectura del frontend

```
frontend/src/
├── components/   → componentes visuales (ui/ reutilizables, por dominio)
├── layouts/      → shell de la aplicación (navegación superior + barra de sesión inferior)
├── pages/        → una carpeta por pantalla
├── contexts/     → estado demo compartido en memoria (MockDataContext)
├── hooks/        → lógica reutilizable (useSimulation)
├── mocks/        → datos ficticios separados de los componentes
├── services/     → cliente HTTP (axios) preparado para la API futura
├── routes/       → configuración de navegación
├── types/        → tipos de dominio espejo de los contratos de la API
└── utils/        → funciones puras (geo, formatos, estimaciones)
```

Principios aplicados:

- **Separación de datos y presentación:** los mocks viven en `src/mocks/` y se
  consumen a través de `MockDataContext`, de modo que reemplazarlos por llamadas a
  la API solo afecta la capa de datos.
- **Sin lógica de negocio en componentes:** los cálculos (distancias, batería,
  compatibilidad) viven en `utils/` y `hooks/`.
- **Simulación acotada:** la simulación visual está aislada en `useSimulation` y la
  pantalla de simulación, claramente rotulada como demostrativa.

## 6. Justificación de tecnologías

| Tecnología | Justificación |
|---|---|
| React + TypeScript | Ecosistema maduro para dashboards; tipado estático reduce errores en contratos. |
| Vite | Servidor de desarrollo y build extremadamente rápidos; configuración mínima. |
| Tailwind CSS v4 | Sistema de diseño consistente mediante tokens (`@theme`); sin CSS manual disperso. |
| React Router v7 | Enrutado declarativo estándar del ecosistema. |
| MapLibre GL | Mapas open-source WebGL (sin API keys): relieve 3D, perspectiva y rutas con telemetría. |
| Lucide React | Iconografía SVG consistente y ligera. |
| FastAPI | Documentación OpenAPI automática, validación con Pydantic y rendimiento async. |
| Pydantic v2 + pydantic-settings | Contratos tipados y configuración por variables de entorno. |
| SQLAlchemy 2.0 + Alembic | ORM maduro con migraciones versionadas. |
| PostgreSQL | Relacional robusto; PostGIS disponible si se requieren consultas geoespaciales. |
| Docker Compose | Entorno local reproducible (db + backend + frontend). |

## 7. Decisiones registradas

- **ADR-001 — Monolito modular:** se prioriza simplicidad operativa; las fronteras
  por módulo permiten extracción futura.
- **ADR-002 — Venv fuera de Documents:** en la máquina de desarrollo, Python no
  puede escribir en `Documents` (Control de acceso a carpetas), por lo que el venv
  local vive en `%LOCALAPPDATA%\Aereovia\venv`. Ver guía de desarrollo.
- **ADR-003 — Datos demo en memoria:** el prototipo no implementa persistencia real;
  el estado vive en `MockDataContext` y se reinicia al recargar. Ninguna pantalla
  afirma guardar en PostgreSQL.
- **ADR-004 — Stubs 501 honestos:** los endpoints de módulos no implementados
  responden `501 Not Implemented` con referencia al roadmap, evitando "funcionalidad
  fantasma".
- **ADR-005 — Coordenadas verificadas:** Hospital de Nazareth (4.17258, -74.14705)
  y Hospital El Tunal (4.5718, -74.1286) verificadas con OpenStreetMap/Nominatim
  (dic. 2026). El origen es un escenario propuesto, no operativo.
- **ADR-006 — Autorización JWT por dependencias:** todos los routers operativos
  exigen un Bearer token válido (401 sin token) mediante `get_current_user`;
  la gestión de usuarios queda restringida al rol admin (403 para el resto) y
  la matriz de permisos vive en `app/modules/auth/permissions.py`.

## 8. Seguridad

- Configuración sensible exclusivamente por variables de entorno (`.env.example`
  como plantilla, `.env` ignorado por git).
- Autenticación JWT activa (Fase 2): login JWT, /auth/me y protección de endpoints por rol; las claves del entorno local siguen siendo placeholders de desarrollo.
- CORS restringido a los orígenes del frontend en desarrollo.
- La plataforma nunca expone comandos hacia drones físicos.