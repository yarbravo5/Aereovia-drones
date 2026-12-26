# Aereovía — Abastecimiento de Medicamentos con Drones

Desarrollo de una plataforma web para gestionar y monitorear entregas simuladas de
medicamentos mediante drones virtuales hacia el Hospital de Nazareth, en la localidad
de Sumapaz, Bogotá D.C.

> **Prototipo — Fase 1 (arquitectura y visual).** Proyecto universitario de
> ingeniería de software.

## Objetivo general

Desarrollar una plataforma web para la gestión, planificación y monitoreo de
**escenarios simulados** de abastecimiento de medicamentos mediante aeronaves no
tripuladas, desde un punto de almacenamiento de origen (bodega propuesta en el
Hospital El Tunal) hacia el Hospital de Nazareth (vereda Nazareth, Sumapaz).

**Restricción fundamental:** la plataforma es exclusivamente de simulación. No se
conecta con drones físicos, controladores de vuelo ni sistemas reales de
navegación.

## Estado actual (Fase 1)

| Componente | Estado |
|---|---|
| Monorepo (frontend + backend + docs + infra) | ✅ Estructurado |
| Frontend navegable (9 pantallas, datos demo) | ✅ Compila y arranca |
| Backend FastAPI modular con `/api/v1` y `/health` | ✅ Arranca; módulos con stubs 501 |
| Base de datos PostgreSQL | ⏳ Modelos preparados (Fase 2) |
| Autenticación JWT | ⏳ Preparada (Fase 2) |
| Docker Compose | 📄 Archivos preparados (no validados en esta máquina) |

Las pantallas funcionan con **datos ficticios en memoria**; ninguna operación
persiste realmente.

## Tecnologías

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7,
  MapLibre GL (mapas 3D con relieve), Lucide React, Axios.
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic (Fase 2),
  JWT (Fase 2).
- **Base de datos:** PostgreSQL 16 (+ PostGIS opcional).
- **Infraestructura:** Docker, Docker Compose, Git/GitHub.

## Arquitectura

**Monorepo + monolito modular** con frontend y backend separados, API REST
versionada (`/api/v1`) y WebSockets previstos para la simulación (Fase 7).
Documentación completa en [`docs/architecture/architecture.md`](docs/architecture/architecture.md).

## Estructura del repositorio

```
Aereovia-drones/
├── frontend/           # React + TypeScript (prototipo navegable)
├── backend/            # FastAPI modular (app/core, modules, domain, api)
├── database/           # migraciones (Alembic) y seeds — Fase 2
├── docs/               # arquitectura, ER, roadmap, guías, requerimientos
├── docker-compose.yml  # db + backend + frontend
├── .gitignore
└── README.md
```

## Instalación

### Backend

```powershell
cd backend
py -m venv .venv            # ver nota de OneDrive en docs/development/development-guide.md
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

### Frontend

```powershell
cd frontend
npm install
```

## Ejecución

```powershell
# Terminal 1 — backend (http://127.0.0.1:8000/docs)
cd backend && uvicorn app.main:app --reload --port 8000

# Terminal 2 — frontend (http://localhost:5173)
cd frontend && npm run dev
```

Con Docker (opcional): `docker compose up --build` → frontend en `http://localhost:3000`.

## Documentación

| Documento | Contenido |
|---|---|
| [docs/architecture/architecture.md](docs/architecture/architecture.md) | Arquitectura, capas, decisiones (ADR) |
| [docs/architecture/system-diagram.md](docs/architecture/system-diagram.md) | Diagramas Mermaid del sistema |
| [docs/database/entity-relationship.md](docs/database/entity-relationship.md) | Modelo ER (16 entidades) |
| [docs/requirements/functional-modules.md](docs/requirements/functional-modules.md) | Módulos y funcionalidades |
| [docs/development/roadmap.md](docs/development/roadmap.md) | 10 fases del desarrollo |
| [docs/development/development-guide.md](docs/development/development-guide.md) | Instalación, ejecución y troubleshooting |

## Coordenadas del escenario

| Punto | Coordenadas | Fuente |
|---|---|---|
| Hospital de Nazareth (destino) | 4.17258, -74.14705 | OpenStreetMap/Nominatim (vereda Nazareth, Sumapaz) |
| Bodega Hospital El Tunal (origen **propuesto**) | 4.5718, -74.1286 | OpenStreetMap (Cra. 20 #47B Sur 35, Tunjuelito) |

La ruta dibujada en el prototipo es una **línea geométrica de demostración**
(~44.4 km), no una ruta aérea autorizada.

## Flujo de trabajo con Git

`main` (estable) ← `develop` (integración) ← `feature/*` (desarrollo).
No se hacen commits directos sobre `main` ni `develop`.