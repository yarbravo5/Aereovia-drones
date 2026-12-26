# Guía de Desarrollo — Plataforma Aereovía

Cómo instalar y ejecutar el frontend y el backend en desarrollo local.

## 1. Requisitos

| Herramienta | Versión mínima | Verificación |
|---|---|---|
| Node.js | 20 LTS (probado: 24) | `node --version` |
| npm | 10 (probado: 11) | `npm --version` |
| Python | 3.12+ (probado: 3.14) | `py --version` |
| Git | 2.40+ | `git --version` |
| PostgreSQL | 16 (solo Fase 2+) | `psql --version` |
| Docker (opcional) | 24+ | `docker --version` |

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

### 3.4 Ejecutar el servidor

```powershell
# desde backend/ (venv activado)
uvicorn app.main:app --reload --port 8000
```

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

## 5. Docker Compose (opcional)

```powershell
docker compose up --build
```

| Servicio | URL |
|---|---|
| frontend | http://localhost:3000 |
| backend | http://localhost:8000/docs |
| postgres | localhost:5432 (aereovia/aereovia) |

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