# Diagramas del Sistema — Plataforma Aereovía

Diagramas Mermaid de la arquitectura, componentes y flujo de información.
Renderizables en GitHub, VS Code (extensión Mermaid) o mermaid.live.

## 1. Arquitectura general

```mermaid
flowchart TB
    subgraph Cliente["Navegador del usuario"]
        UI["Frontend React + TypeScript (Vite)"]
    end

    subgraph Servidor["Servidor de aplicación"]
        API["API FastAPI — /api/v1 (monolito modular)"]
        subgraph Módulos["Módulos funcionales"]
            AUTH["auth"]
            USERS["users"]
            INV["inventory"]
            REQ["requests"]
            AIR["aircraft"]
            ROUT["routes"]
            MISS["missions"]
            SIM["simulation (WS futuro)"]
            RECP["reception"]
            REP["reports"]
        end
        DOM["Dominio: reglas + cálculos (Haversine, batería)"]
        DBL["Capa de datos: SQLAlchemy + Alembic"]
    end

    DB[("PostgreSQL (+PostGIS opcional)")]

    UI -- "REST /api/v1" --> API
    UI -. "WebSocket (Fase 7)" .-> SIM
    API --> Módulos
    Módulos --> DOM
    Módulos --> DBL
    DBL --> DB
```

## 2. Componentes principales del prototipo (Fase 1)

```mermaid
flowchart LR
    subgraph FE["frontend/src"]
        LAY["layouts/MainLayout<br/>sidebar + topbar"]
        PAGES["pages/ (9 pantallas)"]
        COMP["components/ui + por dominio"]
        CTX["contexts/MockDataContext<br/>(estado demo en memoria)"]
        MOCKS["mocks/ (medicamentos, aeronaves,<br/>solicitudes, misiones, ubicaciones)"]
        HOOK["hooks/useSimulation"]
        MAPS["common/MapView (Leaflet)"]
        UTIL["utils/ (geo, simulación, formatos)"]
    end

    subgraph BE["backend/app"]
        MAIN["main.py (FastAPI + CORS)"]
        V1["api/v1 (health + routers)"]
        MODS["modules/ (10 módulos; auth e inventory implementados, resto stubs 501)"]
        CFG["core/config (pydantic-settings)"]
        CALC["domain/calculations"]
    end

    MOCKS --> CTX --> PAGES
    PAGES --> COMP
    PAGES --> LAY
    PAGES --> MAPS
    PAGES --> HOOK
    HOOK --> UTIL
    MAIN --> V1 --> MODS
    MODS --> CALC
    MAIN --> CFG
```

## 3. Flujo de información del proceso logístico simulado

```mermaid
sequenceDiagram
    actor U as Usuario (Hospital/Almacén)
    participant F as Frontend
    participant B as Backend (futuro)
    participant D as PostgreSQL (futuro)

    U->>F: 1. Registra necesidad (solicitud)
    F->>B: POST /api/v1/requests (Fase 4)
    B->>D: persistir solicitud
    U->>F: 2. Aprueba solicitud
    F->>B: POST /requests/{id}/transitions (Fase 4)
    U->>F: 3. Planifica ruta y selecciona aeronave
    F->>B: GET /routes + /aircraft (compatibilidad)
    B-->>F: distancia (Haversine), tiempo, batería estimada
    U->>F: 4. Crea misión
    F->>B: POST /missions (Fase 6)
    U->>F: 5. Inicia simulación
    F->>F: useSimulation (interpolación local, demo)
    Note over F,B: Fase 7: B emite telemetría por WebSocket
    U->>F: 6. Confirma recepción en destino
    F->>B: POST /reception (Fase 8)
    B->>D: actualiza inventario + auditoría
    U->>F: 7. Consulta reportes
    F->>B: GET /reports (Fase 9)
```

## 4. Navegación del prototipo

Ver [docs/diagrams/screen-flow.md](../diagrams/screen-flow.md).