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
| Backend FastAPI modular con `/api/v1` y `/health` | ✅ Arranca; auth e inventory implementados; resto de módulos con stubs 501 |
| Base de datos PostgreSQL | ✅ Instancia dev activa (nativa); migraciones y seeds activos (roles y usuarios demo) |
| Autenticación JWT | ✅ Completa (Fase 2): login, /auth/me, protección por rol y seeds |
| Inventario (catálogo, stock, movimientos, alertas) | ✅ API y frontend conectados (Fase 3) |
| Docker Compose (perfiles dev) | 📄 Listo; falta validar con Docker Desktop instalado |

El inventario y el inicio de sesión usan la **API real** (Fases 2-3); el resto
de pantallas funciona con datos ficticios en memoria.

## Tecnologías

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7,
  MapLibre GL (mapas 3D con relieve), Lucide React, Axios.
- **Backend:** Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic,
  JWT.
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

## Alta de nuevo desarrollador (una vez por máquina)

1. **Prerrequisitos**: Node.js 20+, Python 3.12+ (comando `py`) y PostgreSQL
   (nativo o Docker). Detalle en la
   [guía de desarrollo](docs/development/development-guide.md) (§1-3).
2. **Frontend**: `cd frontend && npm install && cd ..`
3. **Backend (venv)**:
   ```powershell
   cd backend
   py -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   cd ..
   ```
   (Si `py -m venv` falla con `WinError 2`, ver guía §3.1.)
4. **Variables de entorno**: `copy backend\.env.example backend\.env` y ajustar
   el puerto de `DATABASE_URL` según tu PostgreSQL.
5. **Base de datos (sin Docker)**:
   ```powershell
   psql -U postgres -p <puerto> -f "database\scripts\create-aereovia.sql"
   ```
   Script idempotente: crea rol `aereovia` y base `aereovia`. Con Docker,
   `docker compose up -d` la crea sola (omitir este paso).
   Después de crear la base: aplicar migraciones y seeds (ver la sección Migraciones más abajo).
6. **Arrancar todo**: `npm run dev`

## Ejecución

### Arranque rápido (recomendado)

Tras el alta inicial (sección anterior), desde la raíz del repositorio:

```powershell
docker compose up -d     # solo si la base no es PostgreSQL nativo
npm run dev              # backend (:8000) + frontend (:5173), recarga en vivo
```

`npm run dev` arranca ambos procesos con salida prefijada (`[api]`, `[web]`),
verifica la conexión a PostgreSQL (`[db]`) y se detiene por completo con
Ctrl+C. Variantes: `npm run dev:web` / `npm run dev:api`.

El backend local se conecta a la base mediante `DATABASE_URL` en
`backend/.env` (puerto `5432` Docker o `5433` nativo).

### Migraciones de base de datos (Alembic)

El esquema de la base se gestiona con Alembic. La conexion siempre usa
`DATABASE_URL` de `backend/.env` (nada queda hardcodeado en `alembic.ini`):

```powershell
cd backend
alembic upgrade head      # aplicar las migraciones pendientes
alembic downgrade base    # revertir TODO (elimina las tablas)
alembic current           # revision aplicada en la base
```

Detalle y flujo para generar nuevas migraciones en
[`database/migrations/README.md`](database/migrations/README.md).
Datos demo (roles y usuarios de prueba, idempotentes):

```powershell
backend\.venv\Scripts\python database\seeds\seed.py
```

La password del admin inicial es privada (`SEED_ADMIN_PASSWORD` en
`backend/.env`, nunca en el repositorio); las credenciales demo están
documentadas en [`database/seeds/README.md`](database/seeds/README.md).
Al abrir la app se pide inicio de sesión: usá las cuentas demo.

### Sin venv local (backend en Docker)

Si el venv de Python no puede crearse (ver
[docs/development/development-guide.md](docs/development/development-guide.md),
sección 3.1), el backend puede correr también en Docker:

```powershell
docker compose --profile backend up -d     # db + backend
npm run dev:web                       # el proxy de Vite (/api) funciona igual
```

### Stack completo en Docker

```powershell
docker compose --profile full up -d --build   # frontend: http://localhost:3000
```

### Perfiles de Docker Compose

| Comando | Qué levanta |
|---|---|
| `docker compose up -d` | Solo PostgreSQL |
| `docker compose --profile backend up -d` | PostgreSQL + backend |
| `docker compose --profile full up -d --build` | PostgreSQL + backend + frontend (nginx) |
| `docker compose --profile full down` | Detiene y elimina todo el stack |

### Sin Docker (PostgreSQL nativo)

Si Docker no está disponible, la base puede ser una instalación local de
PostgreSQL. En esta máquina: servicio `postgresql-x64-18`, **puerto 5433**;
creación de usuario/base y flujo diario en
[docs/development/development-guide.md](docs/development/development-guide.md), §5.3. Una vez creada la base, `npm run dev` levanta todo igual.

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