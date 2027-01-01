import type { Json } from "../lib/database.types";
import type { GeoFeature, MultiPolygonGeometry, PolygonGeometry } from "../map/geoProjection";

export interface PublishedBoundaryRow {
  id: string;
  entity_id: string;
  boundary_key: string;
  geometry_geojson: Json;
}

export interface PublishedEntityRow {
  id: string;
  entity_type: string;
  canonical_key: string;
  name_en: string;
  name_ar: string | null;
}

type JsonObject = { [key: string]: Json | undefined };

function isJsonObject(value: Json): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPosition(value: Json | undefined): value is [number, number] {
  return Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    Number.isFinite(value[0]) &&
    typeof value[1] === "number" &&
    Number.isFinite(value[1]) &&
    value[0] >= -180 && value[0] <= 180 &&
    value[1] >= -90 && value[1] <= 90;
}

function isRing(value: Json | undefined): value is [number, number][] {
  if (!Array.isArray(value) || value.length < 4 || !value.every(isPosition)) return false;
  const first = value[0]!;
  const last = value[value.length - 1]!;
  return Math.abs(first[0] - last[0]) < 1e-10 &&
    Math.abs(first[1] - last[1]) < 1e-10;
}

function isPolygonCoordinates(value: Json | undefined): value is [number, number][][] {
  return Array.isArray(value) && value.length > 0 && value.every(isRing);
}

function parseGeometry(value: Json): PolygonGeometry | MultiPolygonGeometry | null {
  if (!isJsonObject(value)) return null;
  if (value.type === "Polygon" && isPolygonCoordinates(value.coordinates)) {
    return {
      type: "Polygon",
      coordinates: value.coordinates as [number, number][][],
    };
  }
  if (
    value.type === "MultiPolygon" &&
    Array.isArray(value.coordinates) &&
    value.coordinates.length > 0 &&
    value.coordinates.every(isPolygonCoordinates)
  ) {
    return {
      type: "MultiPolygon",
      coordinates: value.coordinates as [number, number][][][],
    };
  }
  return null;
}

/**
 * Converts only the approved boundary rows returned through published-release RLS
 * into renderer features. Missing entities and malformed geometry are skipped.
 */
export function buildPublishedMapFeatures(
  boundaries: readonly PublishedBoundaryRow[],
  entities: readonly PublishedEntityRow[],
): GeoFeature[] {
  const entityById = new Map(entities.map((entity) => [entity.id, entity]));
  const features: GeoFeature[] = [];

  for (const boundary of boundaries) {
    const entity = entityById.get(boundary.entity_id);
    if (!entity) continue;

    const geometry = parseGeometry(boundary.geometry_geojson);
    if (!geometry) continue;

    features.push({
      type: "Feature",
      id: boundary.id,
      properties: {
        boundaryKey: boundary.boundary_key,
        entityId: entity.id,
        canonicalKey: entity.canonical_key,
        entityType: entity.entity_type,
        nameEn: entity.name_en,
        ...(entity.name_ar ? { nameAr: entity.name_ar } : {}),
      },
      geometry,
    });
  }

  return features;
}
