import { describe, expect, it } from "vitest";
import type { Json } from "../src/lib/database.types";
import {
  buildPublishedMapFeatures,
  type PublishedBoundaryRow,
  type PublishedEntityRow,
} from "../src/historical/publishedScenarioMap";

const entities: PublishedEntityRow[] = [{
  id: "entity-1",
  entity_type: "province",
  canonical_key: "example-province",
  name_en: "Example Province",
  name_ar: "مقاطعة تجريبية",
}];

function boundary(
  geometry: Json,
  overrides: Partial<PublishedBoundaryRow> = {},
): PublishedBoundaryRow {
  return {
    id: "boundary-1",
    entity_id: "entity-1",
    boundary_key: "feature-1",
    geometry_geojson: geometry,
    ...overrides,
  };
}

const validPolygon: Json = {
  type: "Polygon",
  coordinates: [[
    [10, 40], [11, 40], [11, 41], [10, 41], [10, 40],
  ]],
};

describe("published scenario map adapter", () => {
  it("converts a verified boundary into a Pixi GeoFeature with historical labels", () => {
    const features = buildPublishedMapFeatures([boundary(validPolygon)], entities);

    expect(features).toHaveLength(1);
    expect(features[0]).toMatchObject({
      type: "Feature",
      id: "boundary-1",
      properties: {
        entityId: "entity-1",
        entityType: "province",
        canonicalKey: "example-province",
        nameEn: "Example Province",
        nameAr: "مقاطعة تجريبية",
      },
      geometry: {
        type: "Polygon",
      },
    });
  });

  it("does not display a boundary whose entity is missing", () => {
    const features = buildPublishedMapFeatures(
      [boundary(validPolygon, { entity_id: "missing-entity" })],
      entities,
    );
    expect(features).toEqual([]);
  });

  it("rejects malformed or unsupported geometry even when it came from the database", () => {
    const invalid: Json = {
      type: "LineString",
      coordinates: [[10, 40], [11, 41]],
    };
    expect(buildPublishedMapFeatures([boundary(invalid)], entities)).toEqual([]);
  });

  it("rejects an open polygon ring", () => {
    const openRing: Json = {
      type: "Polygon",
      coordinates: [[
        [10, 40], [11, 40], [11, 41], [10, 41],
      ]],
    };
    expect(buildPublishedMapFeatures([boundary(openRing)], entities)).toEqual([]);
  });

  it("rejects longitude and latitude outside WGS84 bounds", () => {
    const invalidCoordinates: Json = {
      type: "Polygon",
      coordinates: [[
        [10, 40], [181, 40], [11, 41], [10, 41], [10, 40],
      ]],
    };
    expect(buildPublishedMapFeatures([boundary(invalidCoordinates)], entities)).toEqual([]);
  });

  it("accepts a valid MultiPolygon", () => {
    const geometry: Json = {
      type: "MultiPolygon",
      coordinates: [
        [[[10, 40], [11, 40], [11, 41], [10, 41], [10, 40]]],
        [[[12, 40], [13, 40], [13, 41], [12, 41], [12, 40]]],
      ],
    };
    const features = buildPublishedMapFeatures([boundary(geometry)], entities);
    expect(features).toHaveLength(1);
    expect(features[0]?.geometry.type).toBe("MultiPolygon");
  });
});
