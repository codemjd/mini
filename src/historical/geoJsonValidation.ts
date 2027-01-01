export type HistoricalEntityType =
  | "country"
  | "territory"
  | "province"
  | "municipality"
  | "city"
  | "other";

export type TemporalBasis =
  | "dated_snapshot"
  | "documented_change_history"
  | "nearest_snapshot"
  | "modern_substitute"
  | "generated";

export type BoundaryPrecision =
  | "surveyed"
  | "reconstructed"
  | "generalized"
  | "approximate"
  | "unknown";

export interface HistoricalSourcePolicy {
  sourceKey: string;
  licenseId: string;
  commercialUseAllowed: boolean;
  reviewStatus: "candidate" | "verified" | "rejected";
  dataYearFrom?: number;
  dataYearTo?: number;
  attributionText?: string | null;
}

export interface HistoricalValidationIssue {
  featureIndex: number | null;
  featureKey: string | null;
  code: string;
  message: string;
}

export interface HistoricalValidationReport {
  valid: boolean;
  targetDate: string;
  featureCount: number;
  acceptedFeatureCount: number;
  issues: HistoricalValidationIssue[];
}

type JsonRecord = Record<string, unknown>;

const ENTITY_TYPES = new Set<HistoricalEntityType>([
  "country",
  "territory",
  "province",
  "municipality",
  "city",
  "other",
]);

const ACCEPTED_TEMPORAL_BASES = new Set<TemporalBasis>([
  "dated_snapshot",
  "documented_change_history",
]);

const ACCEPTED_PRECISION = new Set<BoundaryPrecision>([
  "surveyed",
  "reconstructed",
  "generalized",
]);

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day;
}

function isPosition(value: unknown): value is number[] {
  return Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1]) &&
    value[0] >= -180 && value[0] <= 180 &&
    value[1] >= -90 && value[1] <= 90;
}

function samePosition(a: number[], b: number[]): boolean {
  return Math.abs(a[0]! - b[0]!) < 1e-10 &&
    Math.abs(a[1]! - b[1]!) < 1e-10;
}

function validateRing(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 4) return false;
  if (!value.every(isPosition)) return false;
  return samePosition(value[0] as number[], value[value.length - 1] as number[]);
}

function validatePolygonCoordinates(value: unknown): boolean {
  return Array.isArray(value) &&
    value.length > 0 &&
    value.every(validateRing);
}

function validateGeometry(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.type === "Polygon") {
    return validatePolygonCoordinates(value.coordinates);
  }
  if (value.type === "MultiPolygon") {
    return Array.isArray(value.coordinates) &&
      value.coordinates.length > 0 &&
      value.coordinates.every(validatePolygonCoordinates);
  }
  return false;
}

function requiresAttribution(licenseId: string): boolean {
  const license = licenseId.toLowerCase();
  return license.includes("cc-by") ||
    license.includes("cc by") ||
    license.includes("odbl") ||
    license.includes("open data commons attribution");
}

function issue(
  issues: HistoricalValidationIssue[],
  featureIndex: number,
  featureKey: string | null,
  code: string,
  message: string,
): void {
  issues.push({ featureIndex, featureKey, code, message });
}

/**
 * Validates imported historical polygons before any data is staged for release.
 * This is intentionally stricter than a generic GeoJSON parser: dates, provenance,
 * commercial-use permission, temporal evidence, review state and geometry all matter.
 */
export function validateHistoricalFeatureCollection(
  input: unknown,
  sourcePolicies: ReadonlyMap<string, HistoricalSourcePolicy>,
  targetDate = "1936-01-01",
  minConfidence = 0.75,
): HistoricalValidationReport {
  const issues: HistoricalValidationIssue[] = [];

  if (!isDate(targetDate)) {
    issues.push({
      featureIndex: null,
      featureKey: null,
      code: "invalid_target_date",
      message: "The target scenario date must be a real YYYY-MM-DD date.",
    });
    return {
      valid: false,
      targetDate,
      featureCount: 0,
      acceptedFeatureCount: 0,
      issues,
    };
  }

  if (!Number.isFinite(minConfidence) || minConfidence < 0 || minConfidence > 1) {
    issues.push({
      featureIndex: null,
      featureKey: null,
      code: "invalid_confidence_threshold",
      message: "minConfidence must be between 0 and 1.",
    });
    return {
      valid: false,
      targetDate,
      featureCount: 0,
      acceptedFeatureCount: 0,
      issues,
    };
  }

  if (!isRecord(input) || input.type !== "FeatureCollection" || !Array.isArray(input.features)) {
    issues.push({
      featureIndex: null,
      featureKey: null,
      code: "invalid_feature_collection",
      message: "Input must be a GeoJSON FeatureCollection with a features array.",
    });
    return {
      valid: false,
      targetDate,
      featureCount: 0,
      acceptedFeatureCount: 0,
      issues,
    };
  }

  if (input.features.length === 0) {
    issues.push({
      featureIndex: null,
      featureKey: null,
      code: "empty_feature_collection",
      message: "An empty FeatureCollection cannot be imported as historical boundary data.",
    });
  }

  const seenFeatureKeys = new Set<string>();
  const seenEntityKeys = new Set<string>();
  let acceptedFeatureCount = 0;

  input.features.forEach((feature, index) => {
    const initialErrorCount = issues.length;
    if (!isRecord(feature) || feature.type !== "Feature") {
      issue(issues, index, null, "invalid_feature", "Each item must be a GeoJSON Feature.");
      return;
    }

    const properties = isRecord(feature.properties) ? feature.properties : null;
    const geometry = feature.geometry;
    if (!properties) {
      issue(issues, index, null, "missing_properties", "Feature properties must be an object.");
      return;
    }

    const featureKey = typeof properties.sourceFeatureKey === "string"
      ? properties.sourceFeatureKey
      : null;
    const sourceKey = typeof properties.sourceKey === "string"
      ? properties.sourceKey
      : null;
    const entityKey = typeof properties.entityKey === "string"
      ? properties.entityKey
      : null;

    if (!featureKey?.trim()) {
      issue(issues, index, featureKey, "missing_source_feature_key", "sourceFeatureKey is required.");
    } else if (seenFeatureKeys.has(featureKey)) {
      issue(issues, index, featureKey, "duplicate_source_feature_key", "sourceFeatureKey must be unique in the import batch.");
    } else {
      seenFeatureKeys.add(featureKey);
    }

    if (!entityKey?.trim()) {
      issue(issues, index, featureKey, "missing_entity_key", "entityKey is required.");
    } else if (seenEntityKeys.has(entityKey)) {
      issue(issues, index, featureKey, "duplicate_entity_key", "Each imported boundary feature must identify one unique entity.");
    } else {
      seenEntityKeys.add(entityKey);
    }

    if (!sourceKey?.trim()) {
      issue(issues, index, featureKey, "missing_source_key", "sourceKey must reference a registered source.");
    } else {
      const source = sourcePolicies.get(sourceKey);
      if (!source) {
        issue(issues, index, featureKey, "unknown_source", `Source ${sourceKey} is not registered.`);
      } else {
        if (source.reviewStatus !== "verified") {
          issue(issues, index, featureKey, "source_not_verified", `Source ${sourceKey} has not passed source review.`);
        }
        if (!source.commercialUseAllowed) {
          issue(issues, index, featureKey, "commercial_license_blocked", `Source ${sourceKey} is not cleared for commercial distribution.`);
        }
        if (
          typeof source.dataYearFrom !== "number" ||
          typeof source.dataYearTo !== "number" ||
          source.dataYearFrom > 1936 ||
          source.dataYearTo < 1936
        ) {
          issue(issues, index, featureKey, "source_temporal_coverage_missing", `Source ${sourceKey} does not explicitly cover 1936.`);
        }
        if (
          requiresAttribution(source.licenseId) &&
          !source.attributionText?.trim()
        ) {
          issue(issues, index, featureKey, "attribution_missing", `Source ${sourceKey} requires a recorded attribution statement.`);
        }
      }
    }

    if (!ENTITY_TYPES.has(properties.entityType as HistoricalEntityType)) {
      issue(issues, index, featureKey, "invalid_entity_type", "entityType must be a supported historical entity type.");
    }
    if (typeof properties.canonicalName !== "string" || !properties.canonicalName.trim()) {
      issue(issues, index, featureKey, "missing_canonical_name", "canonicalName is required.");
    }

    if (properties.reviewStatus !== "verified") {
      issue(issues, index, featureKey, "entity_not_verified", "Feature reviewStatus must be verified.");
    }

    if (!isDate(properties.validFrom)) {
      issue(issues, index, featureKey, "invalid_valid_from", "validFrom must be a real YYYY-MM-DD date.");
    } else if (properties.validFrom > targetDate) {
      issue(issues, index, featureKey, "not_yet_valid", "This entity did not yet exist on the scenario date.");
    }

    if (properties.validTo !== undefined && properties.validTo !== null) {
      if (!isDate(properties.validTo)) {
        issue(issues, index, featureKey, "invalid_valid_to", "validTo must be null or a real YYYY-MM-DD date.");
      } else if (isDate(properties.validFrom) && properties.validTo <= properties.validFrom) {
        issue(issues, index, featureKey, "invalid_validity_interval", "validTo must be later than validFrom.");
      } else if (properties.validTo <= targetDate) {
        issue(issues, index, featureKey, "expired_before_scenario", "This entity was no longer valid on the scenario date.");
      }
    }

    if (!ACCEPTED_TEMPORAL_BASES.has(properties.temporalBasis as TemporalBasis)) {
      issue(issues, index, featureKey, "unsupported_temporal_basis", "A nearest-year, modern or generated boundary cannot be presented as a verified 1936 boundary.");
    }

    if (!ACCEPTED_PRECISION.has(properties.precisionStatus as BoundaryPrecision)) {
      issue(issues, index, featureKey, "unsupported_precision", "Approximate or unknown geometry cannot enter a published scenario release.");
    }

    if (
      typeof properties.confidence !== "number" ||
      !Number.isFinite(properties.confidence) ||
      properties.confidence < minConfidence ||
      properties.confidence > 1
    ) {
      issue(issues, index, featureKey, "confidence_below_threshold", `Feature confidence must be at least ${minConfidence}.`);
    }

    if (
      properties.temporalBasis === "dated_snapshot" &&
      properties.sourceVintageYear !== 1936
    ) {
      issue(issues, index, featureKey, "snapshot_year_mismatch", "A dated_snapshot must identify a boundary snapshot from 1936.");
    }

    if (!validateGeometry(geometry)) {
      issue(issues, index, featureKey, "invalid_polygon_geometry", "Geometry must be a valid Polygon or MultiPolygon with closed rings and WGS84 coordinate ranges.");
    }

    if (issues.length === initialErrorCount) {
      acceptedFeatureCount += 1;
    }
  });

  return {
    valid: issues.length === 0 && acceptedFeatureCount === input.features.length,
    targetDate,
    featureCount: input.features.length,
    acceptedFeatureCount,
    issues,
  };
}
