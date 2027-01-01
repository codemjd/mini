import { describe, expect, it } from "vitest";
import {
  validateHistoricalFeatureCollection,
  type HistoricalSourcePolicy,
} from "../src/historical";

const source: HistoricalSourcePolicy = {
  sourceKey: "ARCHIVE_1936",
  licenseId: "CC-BY-4.0",
  commercialUseAllowed: true,
  reviewStatus: "verified",
  dataYearFrom: 1930,
  dataYearTo: 1938,
  attributionText: "Archive attribution statement",
};

const polygon = {
  type: "Feature",
  properties: {
    sourceKey: "ARCHIVE_1936",
    sourceFeatureKey: "feature-001",
    entityKey: "entity-001",
    entityType: "province",
    canonicalName: "Example Province",
    validFrom: "1930-01-01",
    validTo: null,
    temporalBasis: "documented_change_history",
    precisionStatus: "reconstructed",
    reviewStatus: "verified",
    confidence: 0.92,
  },
  geometry: {
    type: "Polygon",
    coordinates: [[
      [10, 40],
      [11, 40],
      [11, 41],
      [10, 41],
      [10, 40],
    ]],
  },
};

function collection(feature: unknown = polygon) {
  return { type: "FeatureCollection", features: [feature] };
}

function validate(feature: unknown, policy: HistoricalSourcePolicy = source) {
  return validateHistoricalFeatureCollection(
    collection(feature),
    new Map([[policy.sourceKey, policy]]),
  );
}

describe("historical GeoJSON provenance validation", () => {
  it("accepts a source-reviewed, commercially cleared, dated polygon", () => {
    const result = validate(polygon);
    expect(result.valid).toBe(true);
    expect(result.acceptedFeatureCount).toBe(1);
    expect(result.issues).toEqual([]);
  });

  it("rejects a source whose license does not allow commercial distribution", () => {
    const result = validate(polygon, {
      ...source,
      licenseId: "CC-BY-NC-SA-4.0",
      commercialUseAllowed: false,
    });
    expect(result.valid).toBe(false);
    expect(result.issues.map((item) => item.code)).toContain("commercial_license_blocked");
  });

  it("rejects a license that requires attribution when no attribution is recorded", () => {
    const result = validate(polygon, { ...source, attributionText: "  " });
    expect(result.issues.map((item) => item.code)).toContain("attribution_missing");
  });

  it("rejects a source that is not explicitly reviewed and verified", () => {
    const result = validate(polygon, { ...source, reviewStatus: "candidate" });
    expect(result.issues.map((item) => item.code)).toContain("source_not_verified");
  });

  it("rejects a nearest-year boundary snapshot", () => {
    const result = validate({
      ...polygon,
      properties: { ...polygon.properties, temporalBasis: "nearest_snapshot" },
    });
    expect(result.issues.map((item) => item.code)).toContain("unsupported_temporal_basis");
  });

  it("requires a 1936 source year for a dated snapshot", () => {
    const result = validate({
      ...polygon,
      properties: {
        ...polygon.properties,
        temporalBasis: "dated_snapshot",
        sourceVintageYear: 1930,
      },
    });
    expect(result.issues.map((item) => item.code)).toContain("snapshot_year_mismatch");
  });

  it("rejects geometry validity intervals that begin after 1936", () => {
    const result = validate({
      ...polygon,
      properties: { ...polygon.properties, validFrom: "1937-01-01" },
    });
    expect(result.issues.map((item) => item.code)).toContain("not_yet_valid");
  });

  it("rejects expired entities", () => {
    const result = validate({
      ...polygon,
      properties: {
        ...polygon.properties,
        validFrom: "1900-01-01",
        validTo: "1935-12-31",
      },
    });
    expect(result.issues.map((item) => item.code)).toContain("expired_before_scenario");
  });

  it("rejects unclosed polygon rings", () => {
    const result = validate({
      ...polygon,
      geometry: {
        type: "Polygon",
        coordinates: [[
          [10, 40], [11, 40], [11, 41], [10, 41],
        ]],
      },
    });
    expect(result.issues.map((item) => item.code)).toContain("invalid_polygon_geometry");
  });

  it("rejects coordinate order/ranges outside WGS84 longitude and latitude", () => {
    const result = validate({
      ...polygon,
      geometry: {
        type: "Polygon",
        coordinates: [[
          [10, 40], [181, 40], [11, 41], [10, 41], [10, 40],
        ]],
      },
    });
    expect(result.issues.map((item) => item.code)).toContain("invalid_polygon_geometry");
  });

  it("rejects feature references to missing source records", () => {
    const result = validateHistoricalFeatureCollection(
      collection({
        ...polygon,
        properties: { ...polygon.properties, sourceKey: "UNKNOWN" },
      }),
      new Map([[source.sourceKey, source]]),
    );
    expect(result.issues.map((item) => item.code)).toContain("unknown_source");
  });

  it("rejects duplicate source feature keys and entity keys", () => {
    const result = validateHistoricalFeatureCollection(
      { type: "FeatureCollection", features: [polygon, polygon] },
      new Map([[source.sourceKey, source]]),
    );
    expect(result.issues.map((item) => item.code)).toContain("duplicate_source_feature_key");
    expect(result.issues.map((item) => item.code)).toContain("duplicate_entity_key");
  });

  it("rejects unknown source year coverage", () => {
    const { dataYearFrom: _from, dataYearTo: _to, ...sourceWithoutYearCoverage } = source;
    const result = validate(polygon, sourceWithoutYearCoverage);
    expect(result.issues.map((item) => item.code)).toContain("source_temporal_coverage_missing");
  });

  it("accepts valid MultiPolygon geometry", () => {
    const result = validate({
      ...polygon,
      geometry: {
        type: "MultiPolygon",
        coordinates: [
          [[[10, 40], [11, 40], [11, 41], [10, 41], [10, 40]]],
          [[[12, 40], [13, 40], [13, 41], [12, 41], [12, 40]]],
        ],
      },
    });
    expect(result.valid).toBe(true);
  });

  it("rejects confidence below the configured release threshold", () => {
    const result = validate({
      ...polygon,
      properties: { ...polygon.properties, confidence: 0.60 },
    });
    expect(result.issues.map((item) => item.code)).toContain("confidence_below_threshold");
  });
});
