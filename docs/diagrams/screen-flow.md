# Flujo de Pantallas del Prototipo

```mermaid
flowchart TD
    HOME["/ → Dashboard"] --> INV["/inventory<br/>Inventario"]
    HOME --> REQ["/requests<br/>Solicitudes"]
    HOME --> AIR["/aircraft<br/>Aeronaves"]
    HOME --> RT["/routes<br/>Planificación de rutas"]
    HOME --> MIS["/missions<br/>Misiones"]
    HOME --> SIM["/simulation<br/>Simulación"]
    HOME --> REP["/reports<br/>Reportes"]
    HOME --> SET["/settings<br/>Configuración"]

    INV -- "detalle / alta demo" --> INV
    REQ -- "crear / aprobar /<br/>transiciones demo" --> REQ
    RT -- "planificar misión (demo)" --> MIS
    MIS -- "consultar detalle" --> MIS
    MIS -- "ir a simulación" --> SIM
    SIM -- "iniciar / pausar /<br/>reanudar / finalizar" --> SIM
```

Puntos clave:

- La **planificación de rutas** crea misiones en el estado en memoria
  (`MockDataContext`), visibles inmediatamente en **Misiones**.
- El detalle de una misión permite saltar a la **Simulación** con la misión
  preseleccionada.
- Todas las transiciones son demostrativas y no persisten al recargar.