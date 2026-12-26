import type { ScenarioLocation } from "../types";

/**
 * Scenario locations for the demo.
 *
 * Coordinates verified against OpenStreetMap / Nominatim (December 2026).
 * The ORIGIN is a PROPOSED scenario (medicine storage at Hospital El Tunal)
 * and is NOT presented as a confirmed operational location.
 * Both points are configurable: replace these constants with values
 * coming from the API in later phases.
 */
export const ORIGIN_LOCATION: ScenarioLocation = {
  id: "loc-tunal",
  name: "Bodega de medicamentos · Subred Sur (Hospital El Tunal)",
  shortName: "Bodega Subred (El Tunal)",
  description:
    "Punto de almacenamiento de origen propuesto para el escenario de demostración. Barrio El Tunal, localidad de Tunjuelito, Bogotá D.C.",
  kind: "origin",
  lat: 4.5718,
  lng: -74.1286,
  source:
    "Aproximación verificada con OpenStreetMap ( Cra. 20 #47B Sur 35, El Tunal, Tunjuelito). Escenario propuesto para la demostración.",
};

export const DESTINATION_LOCATION: ScenarioLocation = {
  id: "loc-nazareth",
  name: "Hospital de Nazareth",
  shortName: "Hospital de Nazareth (destino)",
  description:
    "Punto de destino del escenario logístico. Vereda Nazareth (UPR Río Blanco), localidad de Sumapaz, Bogotá D.C.",
  kind: "destination",
  lat: 4.17258,
  lng: -74.14705,
  source:
    "Coordenadas verificadas con OpenStreetMap / Nominatim (vereda Nazareth, corregimiento de Sumapaz).",
};

export const ROUTE_ID = "route-tunal-nazareth";
export const ROUTE_LABEL = "El Tunal → Nazareth";