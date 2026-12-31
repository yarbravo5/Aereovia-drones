# Modelo Entidad-Relación (inicial)

> Prototipo — Fase 1. Modelo previsto para la base de datos PostgreSQL.
> Los modelos SQLAlchemy iniciales están preparados en `backend/app/modules/*`
> (modelos SQLAlchemy por fase: usuarios, roles, inventario y solicitudes implementados; aeronave preparada para su fase);
> las migraciones viven en `database/migrations/` (inicializadas por fase: roles, usuarios, inventario y solicitudes).

## 1. Diagrama ER (Mermaid)

```mermaid
erDiagram
    ROL ||--o{ USUARIO : "asigna"
    USUARIO ||--o{ SOLICITUD : "registra"
    MEDICAMENTO ||--o{ DETALLE_SOLICITUD : "incluye"
    SOLICITUD ||--|{ DETALLE_SOLICITUD : "compone"
    MEDICAMENTO ||--o{ INVENTARIO : "niveliza"
    UBICACION ||--o{ INVENTARIO : "almacena"
    INVENTARIO ||--o{ MOVIMIENTO_INVENTARIO : "registra"
    USUARIO ||--o{ MOVIMIENTO_INVENTARIO : "ejecuta"
    UBICACION ||--o{ RUTA : "origen"
    UBICACION ||--o{ RUTA : "destino"
    SOLICITUD ||--o{ MISION : "origina"
    AERONAVE ||--o{ MISION : "ejecuta"
    RUTA ||--o{ MISION : "utiliza"
    MISION ||--o{ EJECUCION_SIMULACION : "simula"
    EJECUCION_SIMULACION ||--o{ REGISTRO_SIMULACION : "produce"
    MISION ||--o{ RECEPCION : "entrega"
    RECEPCION ||--|{ DETALLE_RECEPCION : "compone"
    MEDICAMENTO ||--o{ DETALLE_RECEPCION : "incluye"
    USUARIO ||--o{ RECEPCION : "confirma"
    USUARIO ||--o{ AUDITORIA : "genera"
```

## 2. Entidades y atributos principales

Convención: PK = clave primaria, FK = clave foránea. Todas las tablas usan PK
entera autoincremental (`id`) salvo indicación.

### Usuario
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| nombre | VARCHAR(120) | NOT NULL |
| correo | VARCHAR(120) | UNIQUE, NOT NULL |
| contrasena_hash | VARCHAR(255) | NOT NULL (nunca en claro) |
| rol_id | FK → ROL | NOT NULL |
| activo | BOOLEAN | default true |
| creado_en / actualizado_en | TIMESTAMP | auditoría |

### Rol
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| nombre | VARCHAR(60) | UNIQUE (Administrador, Planificador, Almacenista, Auditor, Solicitante) |
| descripcion | VARCHAR(255) | |

**Relación:** ROL 1..* USUARIO (cardinalidad 1:N).

### Medicamento
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| codigo | VARCHAR(20) | UNIQUE (MED-001…) |
| nombre | VARCHAR(120) | |
| categoria | VARCHAR(60) | |
| presentacion | VARCHAR(120) | |
| unidad | VARCHAR(30) | caja, frasco, bolsa… |
| peso_unitario_kg | NUMERIC(8,3) | para estimar carga |
| vencimiento | DATE | |
| proveedor | VARCHAR(120) | |
| almacenamiento | VARCHAR(20) | ambient / cold |

### Inventario
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| medicamento_id | FK → MEDICAMENTO | UNIQUE con ubicacion_id |
| ubicacion_id | FK → UBICACION | |
| cantidad | INTEGER | ≥ 0 |
| stock_minimo | INTEGER | umbral de alerta |

**Relación:** MEDICAMENTO 1..* INVENTARIO (por ubicación); UBICACION 1..* INVENTARIO.

### MovimientoInventario
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| inventario_id | FK → INVENTARIO | |
| usuario_id | FK → USUARIO | |
| tipo | VARCHAR(20) | entrada / salida / ajuste |
| cantidad | INTEGER | firmado |
| motivo | VARCHAR(255) | recepción, despacho, corrección… |
| fecha | TIMESTAMP | |

**Relación:** INVENTARIO 1..* MOVIMIENTO; USUARIO 1..* MOVIMIENTO.

### Ubicación
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| nombre | VARCHAR(120) | |
| tipo | VARCHAR(20) | origen / destino / intermedio |
| latitud / longitud | NUMERIC(9,6) | verificación OSM |
| geom | GEOGRAPHY(Point) | opcional con PostGIS |
| descripcion | VARCHAR(255) | fuente de verificación |

### Solicitud
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| codigo | VARCHAR(20) | UNIQUE (SOL-2026-xxx) |
| usuario_id | FK → USUARIO | responsable |
| ubicacion_destino_id | FK → UBICACION | Hospital de Nazareth |
| prioridad | VARCHAR(10) | low/medium/high/urgent |
| estado | VARCHAR(20) | pendiente → aprobada → en_planificación → en_transporte → recibida / cancelada |
| notas | TEXT | nullable |
| fecha | TIMESTAMP | |

**Relación:** USUARIO 1..* SOLICITUD (1:N).

### DetalleSolicitud
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| solicitud_id | FK → SOLICITUD | ON DELETE CASCADE |
| medicamento_id | FK → MEDICAMENTO | |
| cantidad | INTEGER | > 0 |

**Relación:** SOLICITUD 1..* DETALLE (composición; 1:N obligatoria).

### Aeronave
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| codigo | VARCHAR(20) | UNIQUE (AE-01…) |
| modelo | VARCHAR(120) | |
| tipo | VARCHAR(20) | multirotor / ala_fija / hibrido_vtol |
| velocidad_crucero_kmh | NUMERIC(6,1) | |
| autonomia_min | INTEGER | |
| capacidad_carga_kg | NUMERIC(6,2) | |
| bateria_wh | INTEGER | |
| estado | VARCHAR(20) | disponible / en_mision / mantenimiento / retirada |

### Ruta
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| origen_id | FK → UBICACION | |
| destino_id | FK → UBICACION | |
| distancia_km | NUMERIC(8,2) | Haversine (geométrica, demo) |
| geom | GEOGRAPHY(LINESTRING) | opcional PostGIS |
| etiqueta | VARCHAR(120) | "El Tunal → Nazareth" |

### Misión
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| codigo | VARCHAR(20) | UNIQUE (MIS-2026-xxx) |
| solicitud_id | FK → SOLICITUD | |
| aeronave_id | FK → AERONAVE | |
| ruta_id | FK → RUTA | |
| estado | VARCHAR(20) | planificada / en_curso / completada / cancelada |
| carga_kg | NUMERIC(6,2) | |
| duracion_estimada_min | INTEGER | |
| fecha | TIMESTAMP | |

**Relaciones:** SOLICITUD 1..* MISIÓN; AERONAVE 1..* MISIÓN; RUTA 1..* MISIÓN.

### EjecucionSimulacion
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| mision_id | FK → MISIÓN | |
| iniciada_en / finalizada_en | TIMESTAMP | |
| velocidad_simulacion | NUMERIC(6,1) | factor 60× en demo |
| estado | VARCHAR(20) | |

### RegistroSimulacion
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| ejecucion_id | FK → EJECUCION_SIMULACION | |
| t_seg | INTEGER | tiempo simulado |
| latitud / longitud | NUMERIC(9,6) | posición interpolada |
| bateria_pct | NUMERIC(5,2) | telemetría ficticia |
| velocidad_kmh | NUMERIC(6,1) | |

**Relación:** EJECUCION 1..* REGISTRO (serie temporal de telemetría).

### Recepcion
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| mision_id | FK → MISIÓN | |
| usuario_id | FK → USUARIO | quien confirma |
| fecha | TIMESTAMP | |
| novedades | TEXT | nullable |

### DetalleRecepcion
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| recepcion_id | FK → RECEPCION | ON DELETE CASCADE |
| medicamento_id | FK → MEDICAMENTO | |
| cantidad_recibida | INTEGER | puede diferir de lo solicitado |

### Auditoria
| Atributo | Tipo | Notas |
|---|---|---|
| id | PK | |
| usuario_id | FK → USUARIO | nullable (sistema) |
| entidad | VARCHAR(60) | tabla afectada |
| entidad_id | INTEGER | |
| accion | VARCHAR(20) | crear / actualizar / eliminar / transición |
| detalle_json | JSONB | payload resumido |
| fecha | TIMESTAMP | |

**Relación:** USUARIO 1..* AUDITORIA (0..N si es acción del sistema).

## 3. Cardinalidades resumen

| Relación | Cardinalidad |
|---|---|
| Rol–Usuario | 1:N |
| Usuario–Solicitud | 1:N |
| Solicitud–DetalleSolicitud | 1:N (composición) |
| Medicamento–DetalleSolicitud | 1:N |
| Medicamento–Inventario | 1:N (por ubicación) |
| Ubicación–Inventario | 1:N |
| Inventario–MovimientoInventario | 1:N |
| Ubicación–Ruta | 1:N (origen y destino) |
| Solicitud–Misión | 1:N |
| Aeronave–Misión | 1:N |
| Misión–EjecucionSimulacion | 1:N |
| EjecucionSimulacion–RegistroSimulacion | 1:N |
| Misión–Recepcion | 1:N (normalmente 1) |
| Recepcion–DetalleRecepcion | 1:N (composición) |

## 4. Notas

- **PostGIS:** opcional; `geom` permite consultas espaciales (distancias reales por
  vía, zonas de exclusión). La fase 1 usa Haversine puro en `domain/calculations`.
- **Índices sugeridos (Fase 2):** codigo en medicamento/solicitud/misión/aeronave,
  estado en solicitud/misión, (medicamento_id, ubicacion_id) en inventario,
  fecha en registro_simulacion.
- Los nombres de tabla físicos se definirán en plural en inglés, coherentes con los
  modelos iniciales (`medicines`, `aircraft`…).