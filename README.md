# Aereovía — Plataforma de Abastecimiento de Medicamentos con Drones

Plataforma web para la gestión, planificación y monitoreo de **escenarios simulados**
de abastecimiento de medicamentos mediante aeronaves no tripuladas, desde la bodega de
la Subred Sur (Hospital El Tunal, escenario propuesto) hacia el **Hospital de Nazareth**
(vereda Nazareth, localidad de Sumapaz, Bogotá D.C.).

> Proyecto universitario de ingeniería de software — Fase 1 completada
> (arquitectura y prototipo visual).

## Objetivo general

Desarrollar una plataforma que permita gestionar inventarios de medicamentos, registrar
necesidades de abastecimiento, registrar aeronaves no tripuladas y sus características,
planificar rutas con distancias y consumos estimados, ejecutar **simulaciones virtuales**
de misiones, monitorear el desplazamiento simulado, registrar recepciones, actualizar
inventarios y consultar reportes e indicadores.

**Restricción fundamental:** la plataforma es exclusivamente de simulación. No se
conecta con drones físicos, controladores de vuelo ni sistemas reales de navegación.

## Estado actual (Fase 1)

| Componente | Estado |
|---|---|
| Monorepo (frontend + backend + docs + infra) | ✅ Estructurado |
| Frontend navegable — 9 secciones con datos demo | ✅ Compila y arranca |
| Mapas MapLibre GL: 3D con relieve, ruta SVG, HUD de telemetría | ✅ Funcional |
| Backend FastAPI modular (`/api/v1`, `/health`, stubs 501 honestos) | ✅ Arranca |
| Base de datos PostgreSQL | ⏳ Modelos y ER documentados (Fase 2) |
| Autenticación JWT | ⏳ Preparada (Fase 2) |
| Docker Compose | 📄 Preparado (validar en máquina con Docker) |

Las pantallas funcionan con **datos ficticios en memoria**; ninguna operación persiste.

## Tecnologías

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7,
  MapLibre GL (mapas 3D con relieve), Lucide React, Axios.
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic (Fase 2),
  JWT (Fase 2).
- **Base de datos:** PostgreSQL 16 (+ PostGIS opcional).
- **Infraestructura:** Docker, Docker Compose, Git/GitHub.

## Arquitectura

**Monorepo + monolito modular** — frontend y backend separados en un repositorio, API
REST versionada (`/api/v1`), WebSockets previstos para telemetría de simulación (Fase 7)
y capa de dominio framework-agnostic en el backend. Interfaz con identidad propia de
"consola de operaciones": tipografía Space Grotesk + IBM Plex Mono, navegación superior,
barra de sesión inferior y pantalla completa.

```
Aereovia-drones/
├── frontend/           # React + TypeScript (prototipo navegable)
├── backend/            # FastAPI modular (core, modules, domain, api)
├── database/           # migraciones (Alembic) y seeds — Fase 2
├── docs/               # arquitectura, ER, roadmap, guías, requerimientos
├── docker-compose.yml  # db + backend + frontend
└── README.md
```

## Instalación y ejecución

```bash
# Backend
cd backend
py -m venv .venv && .venv\Scripts\activate   # ver nota OneDrive en docs/development
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000    # http://127.0.0.1:8000/docs

# Frontend
cd frontend
npm install
npm run dev                                  # http://localhost:5173
```

Con Docker: `docker compose up --build` → frontend en `http://localhost:3000`.

## Escenario geográfico

| Punto | Coordenadas | Fuente |
|---|---|---|
| Hospital de Nazareth (destino) | 4.17258, -74.14705 | OpenStreetMap (vereda Nazareth, Sumapaz) |
| Bodega Subred Sur · Hospital El Tunal (origen **propuesto**) | 4.5718, -74.1286 | OpenStreetMap (Tunjuelito) |

La ruta del prototipo es una **línea geométrica de demostración** (~44.4 km), no una
ruta aérea autorizada.

## Documentación

| Documento | Contenido |
|---|---|
| [docs/architecture/architecture.md](docs/architecture/architecture.md) | Arquitectura, capas y decisiones (ADR) |
| [docs/architecture/system-diagram.md](docs/architecture/system-diagram.md) | Diagramas Mermaid del sistema |
| [docs/database/entity-relationship.md](docs/database/entity-relationship.md) | Modelo ER (16 entidades) |
| [docs/requirements/functional-modules.md](docs/requirements/functional-modules.md) | Módulos y funcionalidades |
| [docs/development/roadmap.md](docs/development/roadmap.md) | 10 fases del desarrollo |
| [docs/development/development-guide.md](docs/development/development-guide.md) | Instalación, ejecución y troubleshooting |

## Flujo de trabajo con Git

`main` (estable) ← `develop` (integración) ← `feature/*` (desarrollo).
Sin commits directos sobre `main` ni `develop`.
