import { Application, Container, Graphics } from "pixi.js";
import {
  createMapProjection,
  projectFeatureRings,
  type GeoFeature
} from "./geoProjection";

export interface GeoMapStyle {
  fillColor?: number;
  borderColor?: number;
  borderWidth?: number;
  backgroundColor?: number;
}

/**
 * Mount a local GeoJSON map into a host element.
 * The caller owns feature provenance and must provide historically appropriate data.
 * Returns an idempotent cleanup callback.
 */
export async function mountGeoJsonMap(
  host: HTMLElement,
  features: readonly GeoFeature[],
  style: GeoMapStyle = {}
): Promise<() => void> {
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const app = new Application();

  await app.init({
    width,
    height,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    backgroundColor: style.backgroundColor ?? 0x14201c
  });

  const canvas = app.canvas;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  host.replaceChildren(canvas);

  const projection = createMapProjection(features, width, height);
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
          graphics.fill({ color: style.fillColor ?? 0x596f59, alpha: 0.92 });
        }
        graphics.stroke({
          color: style.borderColor ?? 0xc5ad73,
          width: style.borderWidth ?? 1,
          alpha: 0.85
        });
      }
      layer.addChild(graphics);
    }
  }

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    app.destroy();
    host.replaceChildren();
  };
}
