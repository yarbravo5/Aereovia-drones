import { useEffect, useRef } from "react";
import {
  FullscreenControl,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

// MapLibre v6 requires an explicit worker URL under bundlers (Vite).
// Without it the map worker fails to load and the canvas stays blank.
setWorkerUrl(workerUrl);
import type { LatLng, ScenarioLocation } from "../../types";
import { haversineKm, interpolate } from "../../utils/geo";

/**
 * Base style: INLINE raster style — no external style JSON fetch.
 *
 * Layers (top to bottom):
 *   1. OSM raster tiles (free, CORS *, no API key) — the primary basemap.
 *   2. Esri World Imagery satellite (free for prototype use, CORS *) —
 *      FALLBACK: it renders underneath, so if OSM tiles are throttled or
 *      fail, the satellite imagery shows through instead of an empty map.
 *
 * NOTE (learned the hard way): some providers (e.g. CARTO basemaps) serve
 * "API key required" ERROR TILES with HTTP 200 + CORS headers — verifying a
 * tile source by status code is NOT enough.
 */
const BASE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© <a href='https://www.openstreetmap.org/copyright'>OpenStreetMap</a> contributors",
    },
    satellite: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#dfe6ee" } },
    { id: "satellite-fallback", type: "raster", source: "satellite" },
    { id: "osm-base", type: "raster", source: "osm" },
  ],
};

/**
 * Hillshade relief (optional visual, style-gated).
 *
 * ARCHITECTURE DECISION (learned across several iterations):
 * - `setTerrain` is NOT used: line layers render into terrain-tile drape
 *   textures and can silently disappear.
 * - The ROUTE and MARKERS do NOT depend on the style lifecycle at all:
 *   the route is a plain SVG overlay re-projected on every camera move,
 *   and the markers are DOM elements created immediately after map
 *   construction. This is the same mechanism as the (always reliable)
 *   aircraft marker. Only hillshade + sky wait for "styledata".
 */
const HILLSHADE_TILE_URL =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

const ORIGIN_GLYPH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5 12 4l9 5.5V20H3Z"/><path d="M9.5 20v-5.5h5V20"/></svg>`;

const DESTINATION_GLYPH = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6Z"/></svg>`;

const AIRCRAFT_GLYPH = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="5.5" y1="5.5" x2="18.5" y2="18.5"/><line x1="18.5" y1="5.5" x2="5.5" y2="18.5"/></svg><g fill="currentColor"><circle cx="5.5" cy="5.5" r="2.4"/><circle cx="18.5" cy="5.5" r="2.4"/><circle cx="5.5" cy="18.5" r="2.4"/><circle cx="18.5" cy="18.5" r="2.4"/></g>`;

function makeMarkerEl(
  kind: "origin" | "destination" | "aircraft",
  label: string,
  pulse = false,
): HTMLElement {
  const el = document.createElement("div");
  const glyph =
    kind === "origin" ? ORIGIN_GLYPH : kind === "destination" ? DESTINATION_GLYPH : AIRCRAFT_GLYPH;
  el.className = `av-marker av-marker--${kind}${pulse ? " av-marker--pulse" : ""}`;
    const telemetry =
    kind === "aircraft"
      ? `<span class="av-marker__telemetry">BAT <b class="av-tel-bat">—</b> · SIG <b class="av-tel-sig">—</b> · <b class="av-tel-speed">—</b> KM/H</span>`
      : "";
  el.innerHTML = `${glyph}<span class="av-marker__label">${label}</span>${telemetry}`;
  return el;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const ROUTE_SAMPLES = 64;

function makePolyline(attrs: Record<string, string>): SVGPolylineElement {
  const el = document.createElementNS(SVG_NS, "polyline") as SVGPolylineElement;
  el.setAttribute("fill", "none");
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  return el;
}

/**
 * Deterministic camera framing over the scenario corridor.
 *
 * - Interactive maps: 3D perspective (pitch 52, bearing -18), zoom derived
 *   from the container size and corrected for pitch foreshortening.
 * - Dashboard 2D preview: diagonal corridor view (origin on the left,
 *   destination on the right) with pixel budgets reserving margins for
 *   the end pins and their hanging labels on both axes.

 */
function computeScenarioCamera(
  origin: ScenarioLocation,
  destination: ScenarioLocation,
  interactive: boolean,
  containerWidth: number,
  containerHeight: number,
): { center: [number, number]; zoom: number; pitch: number; bearing: number } {
  const routeKm = haversineKm(origin, destination);
  const focus = interpolate(origin, destination, 0.5);
  const cosLat = Math.cos((focus.lat * Math.PI) / 180);
  // Meters per pixel at zoom z (Web Mercator): 156543 * cos(lat) / 2^z.
  const clampZoom = (z: number): number => Math.min(11, Math.max(7.5, Number(z.toFixed(2))));

  if (!interactive) {
    // --- Dashboard 2D preview: diagonal corridor framing ---
    // Rotates the map so the corridor runs left-to-right across the wide
    // banner (origin on the left, destination on the right), mirroring the
    // route hero rendered above it. Pixel budgets reserve margins on both
    // axes for the end pins and their hanging labels.
    const thetaDeg = 75;
    const theta = (thetaDeg * Math.PI) / 180;
    const dLng = (destination.lng - origin.lng) * cosLat;
    const dLat = destination.lat - origin.lat;
    const routeBearing = (Math.atan2(dLng, dLat) * 180) / Math.PI;
    const bearing = routeBearing - thetaDeg;
    const hBudget = Math.max(120, containerWidth - 220);
    const vBudget = Math.max(60, containerHeight - 220);
    const spanPx = Math.min(hBudget / Math.sin(theta), vBudget / Math.cos(theta));
    const metersPerPixel = (routeKm * 1000) / spanPx;
    const flatZoom = Math.log2((156543 * cosLat) / metersPerPixel);
    return { center: [focus.lng, focus.lat], zoom: clampZoom(flatZoom), pitch: 0, bearing };
  }

  // --- Interactive maps: 3D perspective framing ---
  const pitch = 52;
  const minDim = Math.max(160, Math.min(containerWidth, containerHeight));
  const metersPerPixel = (routeKm * 1000 * (1 / 0.65)) / minDim;
  const flatZoom = Math.log2((156543 * cosLat) / metersPerPixel);
  const pitchCorrection = Math.log2(1 / Math.cos((pitch * Math.PI) / 180)) + 0.3;
  return {
    center: [focus.lng, focus.lat],
    zoom: clampZoom(flatZoom - pitchCorrection),
    pitch,
    bearing: -18,
  };
}
/** Live telemetry values shown on the aircraft marker. */
export interface AircraftTelemetry {
  batteryPct: number;
  signalPct: number;
  speedKmh: number;
}

interface MapViewProps {
  origin: ScenarioLocation;
  destination: ScenarioLocation;
  /** Current simulated aircraft position (hidden when null). */
  aircraftPosition?: LatLng | null;
  aircraftLabel?: string;
  /** Live telemetry chip rendered on the aircraft marker (battery, signal, speed). */
  aircraftTelemetry?: AircraftTelemetry | null;
  /**
   * When set, draws the traveled segment in solid green from the origin up to
   * this point, progressively "completing" the route as the aircraft advances.
   */
  traveledTo?: LatLng | null;
  interactive?: boolean;
  /** Show the fullscreen control (defaults to the value of `interactive`). */
  allowFullscreen?: boolean;
  /**
   * Optional image URL rendered inside the origin marker popup (e.g. a photo
   * of the origin facility). Falls back to text if it fails to load.
   */
  originImage?: string;
  /**
   * Optional image URL rendered inside the destination marker popup (e.g. a
   * photo of the destination facility). Falls back to text if it fails to load.
   */
  destinationImage?: string;
  /** Wrapper classes (height must be provided by the parent). */
  className?: string;
}

/**
 * Scenario map (MapLibre GL). Interactive maps render a 3D-look perspective
 * (hillshade + pitch + sky); the dashboard mini-map renders 2D top-down.
 *
 * The route is drawn as a plain SVG overlay (re-projected on every camera
 * move) and the markers are DOM elements — both are independent of the
 * MapLibre style lifecycle, which is what guarantees they are always
 * visible regardless of tile or style loading.
 *
 * The route drawn is a GEOMETRIC DEMO LINE between origin and destination —
 * it does not represent an authorized air route. Telemetry and positions
 * remain simulated.
 */
export function MapView({
  origin,
  destination,
  aircraftPosition = null,
  aircraftLabel = "Aeronave",
  aircraftTelemetry = null,
  traveledTo = null,
  interactive = true,
  allowFullscreen,
  originImage,
  destinationImage,
  className = "h-full w-full",
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const aircraftMarkerRef = useRef<Marker | null>(null);
  const telemetryRef = useRef<AircraftTelemetry | null>(aircraftTelemetry);
  telemetryRef.current = aircraftTelemetry;
  const telemetrySpansRef = useRef<{
    root: HTMLElement | null;
    bat: HTMLElement | null;
    sig: HTMLElement | null;
    speed: HTMLElement | null;
  } | null>(null);

  const applyTelemetry = (): void => {
    const spans = telemetrySpansRef.current;
    const t = telemetryRef.current;
    if (!spans?.root) return;
    if (!t) {
      spans.root.style.display = "none";
      return;
    }
    spans.root.style.display = "";
    if (spans.bat) {
      spans.bat.textContent = `${Math.round(t.batteryPct)}%`;
      spans.bat.style.color =
        t.batteryPct > 50 ? "#4ade80" : t.batteryPct > 25 ? "#fbbf24" : "#f87171";
    }
    if (spans.sig) {
      spans.sig.textContent = `${Math.round(t.signalPct)}%`;
    }
    if (spans.speed) {
      spans.speed.textContent = `${Math.round(t.speedKmh)}`;
    }
  };

  const aircraftLabelRef = useRef(aircraftLabel);
  aircraftLabelRef.current = aircraftLabel;
  const traveledRef = useRef<LatLng | null>(traveledTo);
  traveledRef.current = traveledTo;
  const updateRouteRef = useRef<(() => void) | null>(null);

  const originRef = useRef<[number, number]>([origin.lng, origin.lat]);
  originRef.current = [origin.lng, origin.lat];
  const destinationRef = useRef<[number, number]>([destination.lng, destination.lat]);
  destinationRef.current = [destination.lng, destination.lat];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Fresh DOM node per map instance: safe under React StrictMode
    // double-mount (map.remove() + new Map on a clean node every time).
    const inner = document.createElement("div");
    inner.style.position = "absolute";
    inner.style.inset = "0";
    container.appendChild(inner);

    // Camera computed from the two scenario points: the map loads directly
    // framed on the simulation corridor with BOTH markers visible.
    const camera = computeScenarioCamera(
      origin,
      destination,
      interactive,
      inner.clientWidth || 800,
      inner.clientHeight || 420,
    );

    const map = new MapLibreMap({
      container: inner,
      style: BASE_STYLE,
      center: camera.center,
      zoom: camera.zoom,
      pitch: camera.pitch,
      bearing: camera.bearing,
      maxPitch: 80,
      interactive,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.on("error", (e) => {
      // Surface tile errors instead of failing silently.
      console.error("[MapView] MapLibre error:", (e as { error?: unknown }).error ?? e);
    });

    // --- Dashboard preview framing: diagonal corridor camera ---
    // Deterministic framing recomputed from the live container size, so
    // both end pins and their labels always stay inside the viewport.
    const framePreview = (): void => {
      map.jumpTo(
        computeScenarioCamera(
          origin,
          destination,
          false,
          inner.clientWidth || 800,
          inner.clientHeight || 420,
        ),
      );
    };

    // --- Route overlay (SVG, independent of the style lifecycle) ---
    const svg = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
    svg.style.position = "absolute";
    svg.style.inset = "0";
    svg.style.width = "100%";
    svg.style.height = "100%";
    svg.style.pointerEvents = "none";
    inner.appendChild(svg);

    const routeCasing = makePolyline({
      stroke: "#ffffff",
      "stroke-width": "8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      opacity: "0.95",
    });
    const routeLine = makePolyline({
      stroke: "#2563eb",
      "stroke-width": "3.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "stroke-dasharray": "10 8",
    });
    const traveledCasing = makePolyline({
      stroke: "#ffffff",
      "stroke-width": "9",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      opacity: "0.95",
    });
    const traveledLine = makePolyline({
      stroke: "#16a34a",
      "stroke-width": "5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
    svg.append(routeCasing, routeLine, traveledCasing, traveledLine);

    const projectedPath = (
      from: [number, number],
      to: [number, number],
      samples: number,
    ): string => {
      // Interpolate the geographic segment and project EVERY point through
      // the camera. With a pitched perspective camera, intermediate
      // geographic positions do NOT lie on the straight screen chord between
      // the endpoint projections — the polyline must follow the projected
      // curve so the aircraft marker is always exactly ON the route line.
      const pts: string[] = [];
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const p = map.project([
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
        ]);
        pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      }
      return pts.join(" ");
    };

    const updateRoute = (): void => {
      const planned = projectedPath(originRef.current, destinationRef.current, ROUTE_SAMPLES);
      routeCasing.setAttribute("points", planned);
      routeLine.setAttribute("points", planned);

      const t = traveledRef.current;
      if (t) {
        const done = projectedPath(originRef.current, [t.lng, t.lat], ROUTE_SAMPLES);
        traveledCasing.setAttribute("points", done);
        traveledLine.setAttribute("points", done);
      } else {
        traveledCasing.setAttribute("points", "");
        traveledLine.setAttribute("points", "");
      }
    };
    updateRouteRef.current = updateRoute;

    const onResize = (): void => {
      if (!interactive) {
        // Preview: always re-frame to the current container size.
        framePreview();
      } else {
        // Re-frame if the container was measured while hidden.
        const refreshed = computeScenarioCamera(
          origin,
          destination,
          interactive,
          inner.clientWidth || 800,
          inner.clientHeight || 420,
        );
        if (Math.abs(refreshed.zoom - camera.zoom) > 0.05) {
          map.jumpTo(refreshed);
        }
      }
      updateRoute();
    };

    map.on("move", updateRoute);
    map.on("resize", onResize);
    if (!interactive) {
      // Preview: frame via jumpTo with the computed scenario camera so both
      // end pins are always in view.
      framePreview();
    }
    updateRoute();

    // --- Scenario point markers (DOM, immediate — no style dependency) ---
    const photoCardHtml = (url: string, name: string, caption: string): string =>
      `<div class="av-photo-card"><img src="${url}" alt="${name}" onerror="this.style.display='none'" /><div class="av-photo-card__caption"><strong>${name}</strong><span>${caption}</span></div></div>`;

    const originPopupHtml = originImage
      ? photoCardHtml(originImage, origin.name, "Origen del escenario (propuesto)")
      : `<strong>${origin.name}</strong><br>Origen del escenario (propuesto)`;

    new Marker({ element: makeMarkerEl("origin", origin.shortName) })
      .setLngLat(originRef.current)
      .setPopup(
        new Popup({ offset: 14, closeButton: false }).setHTML(originPopupHtml),
      )
      .addTo(map);

    const destinationPopupHtml = destinationImage
      ? photoCardHtml(destinationImage, destination.name, "Destino del escenario")
      : `<strong>${destination.name}</strong><br>Destino del escenario`;

    new Marker({ element: makeMarkerEl("destination", destination.shortName) })
      .setLngLat(destinationRef.current)
      .setPopup(
        new Popup({ offset: 14, closeButton: false }).setHTML(destinationPopupHtml),
      )
      .addTo(map);

    // --- Controls (DOM, immediate) ---
    if (interactive) {
      map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    }
    if (allowFullscreen ?? interactive) {
      map.addControl(new FullscreenControl(), "top-right");
    }

    // --- Optional style-gated visuals (hillshade + sky) ---
    const installExtras = (): void => {
      if (map.getSource("dem-hs")) return; // already installed
      if (!map.isStyleLoaded()) return; // wait for the next styledata event

      try {
        map.addSource("dem-hs", {
          type: "raster-dem",
          tiles: [HILLSHADE_TILE_URL],
          encoding: "terrarium",
          tileSize: 256,
          maxzoom: 12,
          attribution: "Relief: AWS Terrain Tiles (Terrarium)",
        });
        map.addLayer({
          id: "hillshade",
          type: "hillshade",
          source: "dem-hs",
          paint: {
            "hillshade-exaggeration": 0.4,
            "hillshade-shadow-color": "#4a4436",
            "hillshade-highlight-color": "#ffffff",
            "hillshade-accent-color": "#8a8a8a",
          },
        });
      } catch (hillshadeError) {
        console.error("[MapView] hillshade setup failed:", hillshadeError);
      }

      if (interactive) {
        try {
          map.setSky({
            "sky-color": "#bfd3ef",
            "horizon-color": "#f3f6fa",
            "fog-color": "#e3ebf5",
            "sky-horizon-blend": 0.5,
            "horizon-fog-blend": 0.4,
            "fog-ground-blend": 0.6,
            "atmosphere-blend": 0.35,
          });
        } catch (skyError) {
          console.error("[MapView] sky setup failed:", skyError);
        }
      }
    };

    map.on("styledata", installExtras);
    installExtras();

    return () => {
      updateRouteRef.current = null;
      aircraftMarkerRef.current = null;
      mapRef.current = null;
      map.off("move", updateRoute);
      map.off("resize", onResize);
      map.off("styledata", installExtras);
      map.remove();
      inner.remove();
    };
  }, [interactive, allowFullscreen, origin, destination, originImage, destinationImage]);

  // Aircraft marker follows the simulated position
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (aircraftPosition) {
      const lngLat: [number, number] = [aircraftPosition.lng, aircraftPosition.lat];
      if (!aircraftMarkerRef.current) {
        const marker = new Marker({
          element: makeMarkerEl("aircraft", aircraftLabelRef.current, true),
        })
          .setLngLat(lngLat)
          .setPopup(
            new Popup({ offset: 14, closeButton: false }).setHTML(
              `<strong>${aircraftLabelRef.current}</strong><br>Posición simulada (demo)`,
            ),
          )
          .addTo(map);
        aircraftMarkerRef.current = marker;
        const markerEl = marker.getElement();
        telemetrySpansRef.current = {
          root: markerEl.querySelector<HTMLElement>(".av-marker__telemetry"),
          bat: markerEl.querySelector<HTMLElement>(".av-tel-bat"),
          sig: markerEl.querySelector<HTMLElement>(".av-tel-sig"),
          speed: markerEl.querySelector<HTMLElement>(".av-tel-speed"),
        };
        applyTelemetry();
      } else {
        aircraftMarkerRef.current.setLngLat(lngLat);
      }
    } else if (aircraftMarkerRef.current) {
aircraftMarkerRef.current.remove();
      telemetrySpansRef.current = null;
      aircraftMarkerRef.current = null;
    }
  }, [aircraftPosition]);

  // Aircraft telemetry chip (battery / signal / speed) live updates
  useEffect(() => {
    applyTelemetry();
  }, [aircraftTelemetry]);

  // Traveled segment overlay (progressive route completion)
  useEffect(() => {
    updateRouteRef.current?.();
  }, [traveledTo]);

  return <div ref={containerRef} className={`${className} relative`} />;
}