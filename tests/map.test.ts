import { describe, expect, it } from "vitest";
import { createMapProjection, projectFeatureRings, type GeoFeature } from "../src/map/geoProjection";

const sample: GeoFeature = {
  type: "Feature",
  id: "sample",
  properties: {},
  geometry: {
    type: "Polygon",
    coordinates: [[
      [-10, 35],
      [10, 35],
      [10, 55],
      [-10, 55],
      [-10, 35]
    ]]
  }
};

describe("GeoJSON map projection", () => {
  it("fits a feature into the requested viewport", () => {
    const project = createMapProjection([sample], 800, 400, 20);
    const outerRing = sample.geometry.type === "Polygon" ? sample.geometry.coordinates[0] ?? [] : [];
    const points = outerRing.map((position) => project(position));
    for (const point of points) {
      expect(point).not.toBeNull();
      expect(point!.x).toBeGreaterThanOrEqual(20);
      expect(point!.x).toBeLessThanOrEqual(780);
      expect(point!.y).toBeGreaterThanOrEqual(20);
      expect(point!.y).toBeLessThanOrEqual(380);
    }
  });

  it("preserves polygon rings when projecting", () => {
    const project = createMapProjection([sample], 800, 400);
    const rings = projectFeatureRings(sample, project);
    expect(rings).toHaveLength(1);
    expect(rings[0]).toHaveLength(1);
    expect(rings[0]?.[0]).toHaveLength(5);
  });

  it("rejects empty feature sets and invalid dimensions", () => {
    expect(() => createMapProjection([], 800, 400)).toThrow();
    expect(() => createMapProjection([sample], 0, 400)).toThrow();
  });
});
