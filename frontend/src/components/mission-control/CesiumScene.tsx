import { useEffect, useImperativeHandle, useRef } from "react";
import type { MutableRefObject, RefObject } from "react";
import * as Cesium from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import type { MissionSimSnapshot, Waypoint } from "../../simulation/MissionSimEngine";
import { haversineKm, interpolate } from "../../utils/geo";

/**
 * CesiumJS base URL for static assets (Workers, Assets, ThirdParty, Widgets).
 * The assets live in public/cesium (copied by scripts/copy-cesium.mjs).
 *
 * NO Cesium Ion token is required nor used:
 * - Imagery: Esri World Imagery (satellite, primary) + OSM (carto, alternative).
 * - Terrain: real elevation from the public AWS Terrarium tiles.
 */
declare global {
  interface Window {
    CESIUM_BASE_URL?: string;
  }
}
window.CESIUM_BASE_URL = "/cesium";

/** Satellite imagery (Esri World Imagery, CORS enabled, no token, ArcGIS z/y/x order). */
const SATELLITE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
/** Alternative cartography (OpenStreetMap raster, CORS enabled, no token). */
const CARTO_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/** Terrarium heightmap tile source (AWS Terrain Tiles, CORS enabled, up to z15). */
const TERRARIUM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const HEIGHTMAP_SIZE = 64;
const TERRARIUM_MAX_ZOOM = 15;

export type ImageryKind = "satellite" | "carto";

export interface SceneStatus {
  phase: "loading" | "ready" | "imageryFallback" | "terrainLimited";
}

export interface CesiumSceneHandle {
  flyToOverview: () => void;
  toggleImagery: () => ImageryKind;
}

interface CesiumSceneProps {
  route: Waypoint[];
  aircraftLabel: string;
  /** Live snapshot getter (read per frame by CallbackProperties - no re-render). */
  getSnapshot: () => MissionSimSnapshot;
  /** Engine subscription: pulses a render while the scene is in on-demand mode. */
  subscribe: (listener: () => void) => () => void;
  /** While running, the scene renders continuously; otherwise on demand. */
  running: boolean;
  /** Camera lock on the aircraft (viewer.trackedEntity). */
  follow: boolean;
  /** Called once the viewer, entities and camera are wired. */
  onReady: () => void;
  /** Scene loading / degradation states surfaced to the UI. */
  onStatus: (status: SceneStatus) => void;
  /** Shared mutable sampler the simulation engine reads ground elevation from. */
  terrainSamplerRef: MutableRefObject<{ sample: (lat: number, lng: number) => number }>;
  sceneRef: RefObject<CesiumSceneHandle | null>;
}

function bearingDeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = Math.PI / 180;
  const lat1 = from.lat * toRad;
  const lat2 = to.lat * toRad;
  const dLon = (to.lng - from.lng) * toRad;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

/**
 * Panoramic tilted view of the whole corridor (used on mount and overview).
 *
 * The camera sits BEHIND the origin along the route direction. Its pitch is
 * computed from the elevation angles at which the camera sees the ORIGIN and
 * the DESTINATION, so both endpoints always land inside the vertical frustum
 * (Cesium fov is 60 degrees). If the angular spread is too wide, the altitude
 * is raised until both points fit with margin.
 */
function corridorView(route: Waypoint[]): {
  destination: Cesium.Cartesian3;
  orientation: Cesium.HeadingPitchRoll;
} {
  const origin = route[0];
  const dest = route[route.length - 1];
  const routeKm = haversineKm(origin, dest);
  const toRad = Math.PI / 180;
  const kmPerDegLat = 111.32;
  const kmPerDegLng = 111.32 * Math.cos(((origin.lat + dest.lat) / 2) * toRad);
  // Route direction in km (x east, y north), then unit vector.
  const dx = (dest.lng - origin.lng) * kmPerDegLng;
  const dy = (dest.lat - origin.lat) * kmPerDegLat;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  // Camera: behind the origin along the route, at proportional altitude.
  const D = Math.max(12, routeKm * 0.55);
  let H = Math.max(8, routeKm * 0.65);
  let angleOrigin = Math.atan2(H, D);
  let angleDest = Math.atan2(H, D + routeKm);
  let guard = 0;
  while (angleOrigin - angleDest > (55 * Math.PI) / 180 && guard < 12) {
    H *= 1.15;
    angleOrigin = Math.atan2(H, D);
    angleDest = Math.atan2(H, D + routeKm);
    guard += 1;
  }

  const camLat = origin.lat + (-uy * D) / kmPerDegLat;
  const camLng = origin.lng + (-ux * D) / kmPerDegLng;
  const pitch = -((angleOrigin + angleDest) / 2);

  return {
    destination: Cesium.Cartesian3.fromDegrees(camLng, camLat, H),
    orientation: new Cesium.HeadingPitchRoll(
      Cesium.Math.toRadians(bearingDeg(origin, dest)),
      pitch,
      0,
    ),
  };
}

/** Traveled polyline positions (route waypoints already passed + current). */
function traveledPositions(route: Waypoint[], snapshot: MissionSimSnapshot): Cesium.Cartesian3[] {
  const points: Cesium.Cartesian3[] = [];
  let remaining = snapshot.distanceTraveledKm;
  for (let i = 0; i < route.length - 1 && remaining > 0; i++) {
    const from = { lat: route[i].lat, lng: route[i].lng };
    const to = { lat: route[i + 1].lat, lng: route[i + 1].lng };
    const segKm = haversineKm(from, to);
    if (remaining >= segKm) {
      points.push(Cesium.Cartesian3.fromDegrees(to.lng, to.lat, snapshot.altitudeM));
      remaining -= segKm;
    } else {
      const pos = interpolate(from, to, segKm > 0 ? remaining / segKm : 1);
      points.push(Cesium.Cartesian3.fromDegrees(pos.lng, pos.lat, snapshot.altitudeM));
      remaining = 0;
    }
  }
  if (points.length === 0 && route.length > 0) {
    points.push(Cesium.Cartesian3.fromDegrees(route[0].lng, route[0].lat, snapshot.altitudeM));
  }
  return points;
}

async function loadTerrariumTile(
  zoom: number,
  x: number,
  y: number,
): Promise<Float32Array | null> {
  try {
    const res = await fetch(`${TERRARIUM_URL}/${zoom}/${x}/${y}.png`);
    if (!res.ok) return null;
    const blob = await res.blob();
    const bitmap = await createImageBitmap(blob);
    const w = bitmap.width;
    const h = bitmap.height;
    if (w === 0 || h === 0) return null;
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, w, h);
    bitmap.close();
    const out = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const elevation = data[i * 4] * 256 + data[i * 4 + 1] + data[i * 4 + 2] / 256 - 32768;
      // Guard the terrain pipeline: non-finite heights crash Cesium tile math.
      out[i] = Number.isFinite(elevation) ? Math.max(-500, Math.min(9000, elevation)) : 0;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Builds a 64x64 heightmap for the requested terrain tile (Web Mercator grid).
 * Terrarium exists up to zoom 15; deeper levels are upsampled from the closest
 * ancestor. Returns null when the tile cannot be fetched (caller decides the
 * degradation).
 */
async function terrariumHeightmap(x: number, y: number, level: number): Promise<Float32Array | null> {
  const zoom = Math.min(level, TERRARIUM_MAX_ZOOM);
  const shift = level - zoom;
  const tx = x >> shift;
  const ty = y >> shift;
  const tile = await loadTerrariumTile(zoom, tx, ty);
  if (!tile) return null;
  const tileSize = 256;
  const sub = tileSize >> shift;
  const ox = (x & ((1 << shift) - 1)) * sub;
  const oy = (y & ((1 << shift) - 1)) * sub;
  const step = sub / HEIGHTMAP_SIZE || 1;
  const flat = new Float32Array(HEIGHTMAP_SIZE * HEIGHTMAP_SIZE);
  for (let r = 0; r < HEIGHTMAP_SIZE; r++) {
    for (let c = 0; c < HEIGHTMAP_SIZE; c++) {
      const sx = Math.min(tileSize - 1, ox + Math.floor(c * step));
      const sy = Math.min(tileSize - 1, oy + Math.floor(r * step));
      flat[r * HEIGHTMAP_SIZE + c] = tile[sy * tileSize + sx];
    }
  }
  return flat;
}

const ORIGIN_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='40' height='40'%3E%3Crect x='1' y='1' width='22' height='22' rx='5' fill='%2316a34a' stroke='white' stroke-width='1.5'/%3E%3Cpath d='M4.5 10.5 12 5l7.5 5.5V19h-15z' fill='none' stroke='white' stroke-width='2' stroke-linejoin='round'/%3E%3Crect x='9.5' y='14' width='5' height='5' fill='white'/%3E%3C/svg%3E";

const DESTINATION_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='40' height='40'%3E%3Crect x='1' y='1' width='22' height='22' rx='5' fill='%2322d3ee' stroke='white' stroke-width='1.5'/%3E%3Cpath d='M10 6.5h4v3.5h3.5v4H14v3.5h-4V14H6.5v-4H10z' fill='%230b1220'/%3E%3C/svg%3E";

/**
 * 3D scenario view (CesiumJS): real terrain + satellite imagery, markers,
 * virtual route, traveled segment and the animated UAS model.
 *
 * Rendering strategy: while the simulation runs, the scene renders
 * continuously (smooth aircraft movement); when idle or paused it switches to
 * Cesium's on-demand mode (requestRenderMode) and only renders on camera
 * interaction or engine pulses - the GPU rests without losing functionality.
 */
export function CesiumScene({
  route,
  aircraftLabel,
  getSnapshot,
  subscribe,
  running,
  follow,
  onReady,
  onStatus,
  terrainSamplerRef,
  sceneRef,
}: CesiumSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const aircraftRef = useRef<Cesium.Entity | null>(null);
  const satelliteProviderRef = useRef<Cesium.UrlTemplateImageryProvider | null>(null);
  const cartoProviderRef = useRef<Cesium.UrlTemplateImageryProvider | null>(null);
  const imageryKindRef = useRef<ImageryKind>("satellite");

  useImperativeHandle(sceneRef, () => ({
    flyToOverview: () => {
      const viewer = viewerRef.current;
      if (!viewer) return;
      viewer.trackedEntity = undefined;
      const view = corridorView(route);
      viewer.camera.flyTo({ destination: view.destination, orientation: view.orientation, duration: 1.6 });
    },
    toggleImagery: () => {
      const viewer = viewerRef.current;
      if (!viewer) return imageryKindRef.current;
      const next: ImageryKind = imageryKindRef.current === "satellite" ? "carto" : "satellite";
      viewer.imageryLayers.removeAll();
      viewer.imageryLayers.addImageryProvider(
        next === "satellite" ? satelliteProviderRef.current! : cartoProviderRef.current!,
      );
      imageryKindRef.current = next;
      viewer.scene.requestRender();
      return next;
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container || viewerRef.current) return;
    let cancelled = false;
    const disposers: Array<() => void> = [];

    const inner = document.createElement("div");
    inner.style.position = "absolute";
    inner.style.inset = "0";
    container.appendChild(inner);

    // --- Imagery providers (no token, CORS friendly) ---
    const satelliteProvider = new Cesium.UrlTemplateImageryProvider({
      url: SATELLITE_URL,
      maximumLevel: 17,
      credit: "Imagery \u00a9 Esri, Maxar, Earthstar Geographics",
    });
    const cartoProvider = new Cesium.UrlTemplateImageryProvider({
      url: CARTO_URL,
      maximumLevel: 19,
      credit: "\u00a9 OpenStreetMap contributors",
    });
    satelliteProviderRef.current = satelliteProvider;
    cartoProviderRef.current = cartoProvider;

    // --- Terrain: real elevation (Terrarium) on the Web Mercator grid ---
    let terrainFailures = 0;
    let terrainSuccesses = 0;
    let terrainLimitedNotified = false;
    const terrain = new Cesium.CustomHeightmapTerrainProvider({
      callback: async (x: number, y: number, level: number) => {
        const heightmap = await terrariumHeightmap(x, y, level);
        if (heightmap) {
          terrainSuccesses += 1;
          return heightmap;
        }
        terrainFailures += 1;
        if (!terrainLimitedNotified && terrainFailures > 30 && terrainSuccesses === 0) {
          terrainLimitedNotified = true;
          onStatus({ phase: "terrainLimited" });
        }
        return new Float32Array(HEIGHTMAP_SIZE * HEIGHTMAP_SIZE);
      },
      width: HEIGHTMAP_SIZE,
      height: HEIGHTMAP_SIZE,
      // Terrarium tiles are standard Web Mercator XYZ: this scheme makes the
      // callback (x, y, level) coordinates match the tile grid exactly.
      tilingScheme: new Cesium.WebMercatorTilingScheme(),
    });

    const viewer = new Cesium.Viewer(inner, {
      baseLayer: new Cesium.ImageryLayer(satelliteProvider),
      terrainProvider: terrain,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      animation: false,
      timeline: false,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
    });
    viewerRef.current = viewer;
    imageryKindRef.current = "satellite";

    // --- Globe quality/performance balance ---
    const globe = viewer.scene.globe;
    globe.enableLighting = true; // sun-based relief shading
    globe.depthTestAgainstTerrain = true;
    globe.showGroundAtmosphere = true;
    globe.baseColor = Cesium.Color.fromCssColorString("#14202f");
    globe.tileCacheSize = 300;
    globe.maximumScreenSpaceError = 2; // default quality: full Sumapaz relief
    viewer.scene.msaaSamples = 2; // smoother model edges at moderate cost
    viewer.scene.screenSpaceCameraController.minimumZoomDistance = 180; // no camera under terrain
    viewer.scene.screenSpaceCameraController.maximumZoomDistance = 4_000_000;
    // Start in on-demand mode; the running effect flips it while simulating.
    viewer.scene.requestRenderMode = true;
    viewer.scene.maximumRenderTimeChange = 0.5;

    // Feed real terrain elevation to the simulation engine altitude model.
    terrainSamplerRef.current = {
      sample: (lat: number, lng: number) => {
        const h = globe.getHeight(Cesium.Cartographic.fromDegrees(lng, lat));
        return typeof h === "number" && !Number.isNaN(h) ? h : 0;
      },
    };

    // --- Loading status: report "ready" once real tiles finished loading ---
    let sawTiles = false;
    let readyNotified = false;
    onStatus({ phase: "loading" });
    disposers.push(
      globe.tileLoadProgressEvent.addEventListener((queued: number) => {
        if (queued > 0) sawTiles = true;
        if (!readyNotified && sawTiles && queued === 0 && globe.tilesLoaded) {
          readyNotified = true;
          onStatus({ phase: "ready" });
        }
        viewer.scene.requestRender();
      }),
    );

    // --- Satellite fallback on tile errors (switch to carto, surface it) ---
    let imageryErrors = 0;
    let fellBack = false;
    const providerEvents = satelliteProvider as unknown as {
      errorEvent?: { addEventListener: (cb: () => void) => () => void };
    };
    if (providerEvents.errorEvent) {
      disposers.push(
        providerEvents.errorEvent.addEventListener(() => {
          imageryErrors += 1;
          if (!fellBack && imageryErrors >= 5 && imageryKindRef.current === "satellite") {
            fellBack = true;
            imageryKindRef.current = "carto";
            viewer.imageryLayers.removeAll();
            viewer.imageryLayers.addImageryProvider(cartoProvider);
            onStatus({ phase: "imageryFallback" });
            viewer.scene.requestRender();
          }
        }),
      );
    }

    // --- Origin and destination markers ---
    const origin = route[0];
    const destination = route[route.length - 1];
    const addMarker = (wp: Waypoint, icon: string): void => {
      viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(wp.lng, wp.lat),
        billboard: {
          image: icon,
          width: 40,
          height: 40,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
          text: wp.name,
          font: "600 12px monospace",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -48),
          horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scaleByDistance: new Cesium.NearFarScalar(2e3, 1.0, 8e4, 0.35),
        },
      });
    };
    addMarker(origin, ORIGIN_ICON);
    addMarker(destination, DESTINATION_ICON);

    // --- Virtual route (dashed cyan) + traveled segment (solid green) ---
    const routePositions = route.map((wp) => Cesium.Cartesian3.fromDegrees(wp.lng, wp.lat));
    viewer.entities.add({
      polyline: {
        positions: routePositions,
        width: 3,
        clampToGround: true,
        material: new Cesium.PolylineDashMaterialProperty({
          color: Cesium.Color.fromCssColorString("#22d3ee"),
          dashLength: 14,
        }),
      },
    });
    viewer.entities.add({
      polyline: {
        positions: new Cesium.CallbackProperty(
          () => traveledPositions(route, getSnapshot()),
          false,
        ) as unknown as Cesium.PositionProperty,
        width: 4,
        material: Cesium.Color.fromCssColorString("#22c55e"),
      },
    });

    // --- Camera interactions must re-render in on-demand mode ---
    disposers.push(
      viewer.camera.changed.addEventListener(() => viewer.scene.requestRender()),
      viewer.camera.moveEnd.addEventListener(() => viewer.scene.requestRender()),
    );

    // --- Initial panoramic tilted view of the corridor ---
    const initialView = corridorView(route);
    viewer.camera.setView({
      destination: initialView.destination,
      orientation: initialView.orientation,
    });

    // --- Aircraft model (verified before wiring) + engine readiness ---
    void (async () => {
      let modelAvailable = true;
      try {
        const res = await fetch("/models/uas-drone.glb", { method: "HEAD" });
        modelAvailable = res.ok;
      } catch {
        modelAvailable = false;
      }
      if (!modelAvailable) {
        console.error("[CesiumScene] uas-drone.glb no disponible en /models/");
      }

      const aircraft = viewer.entities.add({
        name: aircraftLabel,
        position: new Cesium.CallbackProperty(
          () => {
            const s = getSnapshot();
            return Cesium.Cartesian3.fromDegrees(s.position.lng, s.position.lat, s.altitudeM);
          },
          false,
        ) as unknown as Cesium.PositionProperty,
        orientation: new Cesium.CallbackProperty(() => {
          const s = getSnapshot();
          const hpr = new Cesium.HeadingPitchRoll(Cesium.Math.toRadians(90 - s.headingDeg), 0, 0);
          const position = Cesium.Cartesian3.fromDegrees(
            s.position.lng,
            s.position.lat,
            s.altitudeM,
          );
          return Cesium.Transforms.headingPitchRollQuaternion(position, hpr);
        }, false),
        model: modelAvailable
          ? {
              uri: "/models/uas-drone.glb",
              minimumPixelSize: 44,
              scale: 1.0,
            }
          : undefined,
        point: modelAvailable
          ? undefined
          : {
              pixelSize: 12,
              color: Cesium.Color.fromCssColorString("#22d3ee"),
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
            },
        viewFrom: new Cesium.Cartesian3(-150, -150, 100),
      });
      aircraftRef.current = aircraft;
      viewer.scene.requestRender();

      if (!cancelled) onReady();
    })();

    // Engine pulses re-render while the scene is in on-demand mode.
    disposers.push(
      subscribe(() => {
        if (viewerRef.current?.scene.requestRenderMode) {
          viewerRef.current.scene.requestRender();
        }
      }),
    );

    return () => {
      cancelled = true;
      for (const dispose of disposers) dispose();
      viewerRef.current = null;
      aircraftRef.current = null;
      satelliteProviderRef.current = null;
      cartoProviderRef.current = null;
      terrainSamplerRef.current = { sample: () => 0 };
      viewer.destroy();
      inner.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Continuous rendering while simulating, on-demand otherwise.
  useEffect(() => {
    const scene = viewerRef.current?.scene;
    if (!scene) return;
    scene.requestRenderMode = !running;
    scene.requestRender();
  }, [running]);

  // Camera follow toggle (built-in free-orbit tracking).
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    viewer.trackedEntity = follow ? (aircraftRef.current ?? undefined) : undefined;
  }, [follow]);

  return <div ref={containerRef} className="h-full w-full bg-[#0b1220]" />;
}