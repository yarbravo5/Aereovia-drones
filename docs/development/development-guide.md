# Guía de Desarrollo — Plataforma Aereovía

Cómo instalar y ejecutar el frontend y el backend en desarrollo local.

## 1. Requisitos

| Herramienta | Versión mínima | Verificación |
|---|---|---|
| Node.js | 20 LTS (probado: 24) | `node --version` |
| npm | 10 (probado: 11) | `npm --version` |
| Python | 3.12+ (probado: 3.14) | `py --version` |
| Git | 2.40+ | `git --version` |
| PostgreSQL | 16+ (nativo: 18.4 en puerto 5433; o vía Docker) | `psql --version` |
| Docker Desktop | 24+ (opcional; ver §5) | `docker --version` |

## 2. Estructura del repositorio

```
Aereovia-drones/
├── frontend/    → React + TypeScript + Vite + Tailwind
├── backend/     → FastAPI + SQLAlchemy (monolito modular)
├── database/    → migraciones (Alembic) y seeds (Fase 2+)
├── docs/        → documentación técnica
├── docker-compose.yml
└── README.md
```

## 3. Backend (FastAPI)

### 3.1 Crear el entorno virtual

**Situación estándar** (la mayoría de máquinas):

```powershell
cd backend
py -m venv .venv
.venv\Scripts\activate
```

**⚠️ Nota para esta máquina de desarrollo:** el Python instalado (Microsoft
Python Install Manager) **no puede escribir archivos en `Documents`** (Control de
acceso a carpetas / OneDrive), por lo que crear `.venv` dentro del proyecto falla
con `WinError 2`. Solución adoptada: venv fuera de `Documents`:

```powershell
py -m venv C:\Users\USER\AppData\Local\Aereovia\venv
```

Alternativas: desactivar el Control de acceso a carpetas para `python.exe`, o
mover el clon del repositorio fuera de `Documents` (p. ej. `C:\dev\Aereovia-drones`).

### 3.2 Instalar dependencias

```powershell
# con venv activado (o usando la ruta completa del venv)
python -m pip install -r requirements.txt
```

### 3.3 Configurar variables de entorno

```powershell
copy .env.example .env
# editar .env con los valores locales (no usar credenciales reales)
```

En esta máquina `.env` ya está creado: apunta a la base nativa (`localhost:5433`,
ver §5.3). Si se cambia a la db Dockerizada, usar el puerto `5432`.

### 3.4 Ejecutar el servidor

```powershell
# desde backend/ (venv activado)
uvicorn app.main:app --reload --port 8000
```

Desde la raíz del repositorio: `npm run dev` arranca backend y frontend
juntos (ver §5).

- API: `http://127.0.0.1:8000`
- Documentación interactiva: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/v1/health`

### 3.5 Ejecutar tests

```powershell
python -m pytest
```

## 4. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # verificación de tipos + build de producción
npm run preview    # servir el build
```

El servidor de desarrollo redirige `/api/*` a `http://localhost:8000`
(proxy configurado en `vite.config.ts`), por lo que el backend puede
levantarse en paralelo.

**Nota sobre tiles del mapa:** MapLibre GL usa tiles raster de OpenStreetMap (respaldo satelital Esri); se necesita conexión
a internet para ver el fondo del mapa (los marcadores funcionan igual).

**Convención de feedback de API:** las pantallas que consumen la API usan `LoadingState` (spinner de primera carga) y el sistema de toasts global (`contexts/ToastContext.tsx` con `useToast()`): toda falla de una operación principal dispara `toastError(...)` además del banner o error inline correspondiente (las lecturas secundarias con degradación silenciosa, como alertas o etiquetas, lo documentan en el código), y los estados vacíos se muestran solo cuando no hay error de carga (nunca cuando falló). Al integrar endpoints nuevos, seguir el patrón de las páginas de inventario y solicitudes.

## 5. Docker Compose (base de datos y perfiles)

Los servicios se organizan con perfiles para adaptar el stack al flujo de
trabajo:

| Comando | Qué levanta | Uso típico |
|---|---|---|
| `docker compose up -d` | Solo PostgreSQL (`localhost:5432`) | Dev local: base en Docker + `npm run dev` (raíz) |
| `docker compose --profile backend up -d` | PostgreSQL + backend (`localhost:8000`) | Evitar el venv local (ver §3.1) |
| `docker compose --profile full up -d --build` | Todo el stack (frontend nginx en `localhost:3000`) | Demo / prueba integrada |
| `docker compose --profile full down` | Detiene y elimina todo | Limpieza completa |
| `docker compose down` | Detiene solo la db | Limpieza de desarrollo |

Credenciales de la base de datos (desarrollo): usuario `aereovia`, password
`aereovia`, base `aereovia`, puerto `5432`. El volumen `pgdata` persiste los
datos entre reinicios.

### 5.1 Flujo recomendado (DB en Docker + apps locales)

```powershell
# Terminal 0 - base de datos
docker compose up -d

# Terminal 1 - backend + frontend (desde la raíz del repositorio)
npm run dev
```

`backend/.env` debe apuntar al puerto correcto: `localhost:5433` para la base
nativa (§5.3, flujo actual) o `localhost:5432` para la Dockerizada. El proxy
de Vite (`/api` → `http://localhost:8000`) funciona igual con el backend
local o en Docker (el compose expone el puerto 8000).

### 5.2 Estado de Docker en esta máquina

Docker Desktop no está instalado y C: quedó con poco espacio libre, así que
por ahora el proyecto corre **sin Docker** (ver §5.3). El setup con perfiles
queda listo para el día en que se instale Docker Desktop:

```powershell
docker compose config      # valida el YAML y los perfiles
docker compose up -d       # levanta la base de datos (puerto 5432)
```

### 5.3 Sin Docker: PostgreSQL 18 nativo (flujo actual)

Esta máquina tiene PostgreSQL 18.4 instalado como servicio de Windows
(`postgresql-x64-18`), escuchando en el **puerto 5433** (configurado en
`C:\Program Files\PostgreSQL\18\data\postgresql.conf`
con una futura db Dockerizada (que usaría el 5432).

Crear usuario y base (una sola vez; pide la contraseña de `postgres`):

```powershell
# desde la raíz del repositorio
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -U postgres -p 5433 -f "database\scripts\create-aereovia.sql"
```

El script es idempotente; hace esto:

```sql
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'aereovia') THEN
    CREATE ROLE aereovia LOGIN PASSWORD 'aereovia';
  END IF;
END $$;
ALTER ROLE aereovia LOGIN PASSWORD 'aereovia';
SELECT 'CREATE DATABASE aereovia OWNER aereovia'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'aereovia')\gexec
```

Tras crear la base de datos, aplicar migraciones y datos demo (una sola
vez por base; ambos son idempotentes):

```powershell
# desde la raíz del repositorio
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
backend\.venv\Scripts\python.exe database\seeds\seed.py
```

Las credenciales demo están en `database/seeds/README.md`; la password
del admin inicial se configura en `backend/.env` (`SEED_ADMIN_PASSWORD`,
privada) o se genera aleatoriamente en la primera corrida del seed.
Flujo diario (sin Docker):

```powershell
# backend + frontend (desde la raíz; backend/.env apunta a localhost:5433)
npm run dev
```

Para volver a la db Dockerizada en el futuro: cambiar el puerto en
`backend/.env` de `5433` a `5432`.

## 6. Flujo de trabajo con Git

- `main`: rama estable.
- `develop`: integración continua del equipo.
- `feature/*`: desarrollo de funcionalidades (base: `develop`).

```powershell
git switch -c feature/<nombre> origin/develop
# ... trabajar ...
git add -A && git commit -m "feat: descripción breve"
git push -u origin feature/<nombre>
# abrir Pull Request hacia develop
```

## 7. Solución de problemas (Windows)

| Problema | Causa | Solución |
|---|---|---|
| `python` abre la Tienda de Windows | Alias del sistema | Usar `py` o la ruta completa del intérprete |
| `WinError 2` al crear `.venv` | Python bloqueado en `Documents` (CFA/OneDrive) | Crear el venv en `%LOCALAPPDATA%` (ver §3.1) |
| `pytest` no puede escribir `.pytest_cache` | Misma causa que la anterior | Usar `-p no:cacheprovider` (inofensivo) |
| Vite falla con error de JSON tras `npm install` | BOM en `package.json` | Reescribir el archivo sin BOM (UTF-8) |
| Mapa sin fondo | Sin internet (tiles OSM) | Verificar conexión; los datos siguen funcionando |
| `npm` bloquea scripts de esbuild | Política allow-scripts | `npm approve-scripts esbuild` si el build falla |
| `docker` no se reconoce | Docker Desktop no instalado o fuera de PATH | Instalar Docker Desktop y reiniciar la terminal |
| `docker compose up` levanta solo la db | Comportamiento esperado (perfiles) | Ver §5 |