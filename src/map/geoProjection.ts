import { geoMercator } from "d3-geo";

export type GeoPosition = [longitude: number, latitude: number];
export type ProjectedPoint = { x: number; y: number };

export interface PolygonGeometry {
  type: "Polygon";
  coordinates: GeoPosition[][];
}

export interface MultiPolygonGeometry {
  type: "MultiPolygon";
  coordinates: GeoPosition[][][];
}

export interface GeoFeature {
  type: "Feature";
  id?: string | number;
  properties?: Record<string, unknown>;
  geometry: PolygonGeometry | MultiPolygonGeometry;
}

export interface GeoFeatureCollection {
  type: "FeatureCollection";
  features: GeoFeature[];
}

export type ProjectPosition = (position: GeoPosition) => ProjectedPoint | null;

/** Build a deterministic Mercator projection fitted to the supplied GeoJSON extent. */
export function createMapProjection(
  features: readonly GeoFeature[],
  width: number,
  height: number,
  padding = 24
): ProjectPosition {
  if (features.length === 0) throw new Error("At least one map feature is required.");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error("Map dimensions must be positive finite numbers.");
  }
  if (!Number.isFinite(padding) || padding < 0 || padding * 2 >= Math.min(width, height)) {
    throw new Error("Projection padding is outside the available map area.");
  }

  const collection: GeoFeatureCollection = { type: "FeatureCollection", features: [...features] };
  const projection = geoMercator().fitExtent(
    [[padding, padding], [width - padding, height - padding]],
    collection as never
  );

  return (position) => {
    const point = projection(position);
    return point ? { x: point[0], y: point[1] } : null;
  };
}

/** Return projected polygon rings; holes remain separate rings in source order. */
export function projectFeatureRings(
  feature: GeoFeature,
  project: ProjectPosition
): ProjectedPoint[][][] {
  const polygons = feature.geometry.type === "Polygon"
    ? [feature.geometry.coordinates]
    : feature.geometry.coordinates;

  return polygons.map((polygon) =>
    polygon.map((ring) =>
      ring.flatMap((position) => {
        const point = project(position);
        return point ? [point] : [];
      })
    ).filter((ring) => ring.length >= 3)
  ).filter((polygon) => polygon.length > 0);
}
