import { Application, Container, Graphics } from "pixi.js";
import {
  createMapProjection,
  projectFeatureRings,
  type GeoFeature
} from "./geoProjection";

export interface GeoMapOptions {
  fillColor?: number;
  borderColor?: number;
  borderWidth?: number;
  backgroundColor?: number;
  minZoom?: number;
  maxZoom?: number;
  onFeatureSelect?: (feature: GeoFeature) => void;
}

/**
 * Mount a local GeoJSON map into a host element.
 * Supports feature selection, wheel zoom, and pointer panning.
 * The caller owns feature provenance and must provide historically appropriate data.
 * Returns an idempotent cleanup callback.
 */
export async function mountGeoJsonMap(
  host: HTMLElement,
  features: readonly GeoFeature[],
  options: GeoMapOptions = {}
): Promise<() => void> {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const minZoom = options.minZoom ?? 0.65;
  const maxZoom = options.maxZoom ?? 3;

  if (minZoom <= 0 || maxZoom < minZoom) {
    throw new Error("Map zoom limits must be positive and ordered.");
  }

  const projection = createMapProjection(features, width, height);
  const app = new Application();

  await app.init({
    width,
    height,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    backgroundColor: options.backgroundColor ?? 0x14201c
  });

  const canvas = app.canvas;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "none";
  host.replaceChildren(canvas);

  const layer = new Container();
  app.stage.addChild(layer);

  for (const feature of features) {
    const polygons = projectFeatureRings(feature, projection);
    for (const polygon of polygons) {
      const graphics = new Graphics();
      for (const [ringIndex, ring] of polygon.entries()) {
        const points = ring.flatMap(({ x, y }) => [x, y]);
        if (points.length < 6) continue;
        graphics.poly(points);
        if (ringIndex === 0) {
          graphics.fill({ color: options.fillColor ?? 0x596f59, alpha: 0.92 });
        }
        graphics.stroke({
          color: options.borderColor ?? 0xc5ad73,
          width: options.borderWidth ?? 1,
          alpha: 0.85
        });
      }
      if (options.onFeatureSelect) {
        graphics.eventMode = "static";
        graphics.cursor = "pointer";
        graphics.on("pointertap", () => options.onFeatureSelect?.(feature));
      }
      layer.addChild(graphics);
    }
  }

  app.stage.eventMode = "static";
  app.stage.hitArea = app.screen;
  let isPanning = false;
  let lastX = 0;
  let lastY = 0;

  app.stage.on("pointerdown", (event) => {
    isPanning = true;
    lastX = event.global.x;
    lastY = event.global.y;
  });
  const stopPanning = () => { isPanning = false; };
  app.stage.on("pointerup", stopPanning);
  app.stage.on("pointerupoutside", stopPanning);
  app.stage.on("pointermove", (event) => {
    if (!isPanning) return;
    layer.x += event.global.x - lastX;
    layer.y += event.global.y - lastY;
    lastX = event.global.x;
    lastY = event.global.y;
  });

  const handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextZoom = Math.max(minZoom, Math.min(maxZoom, layer.scale.x * factor));
    layer.scale.set(nextZoom);
  };
  canvas.addEventListener("wheel", handleWheel, { passive: false });

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    canvas.removeEventListener("wheel", handleWheel);
    app.destroy();
    host.replaceChildren();
  };
}
