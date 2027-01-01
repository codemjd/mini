import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const MAX_BODY_BYTES = 5 * 1024 * 1024;
const MAX_FEATURES = 250;
const TARGET_DATE = "1936-01-01";
const ALLOWED_ORIGINS = new Set([
  "https://codemjd.github.io",
  "http://localhost:5173",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function response(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function isRealDate(value: unknown): value is string {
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

function closedRing(value: unknown): boolean {
  if (!Array.isArray(value) || value.length < 4 || !value.every(isPosition)) return false;
  const first = value[0] as number[];
  const last = value[value.length - 1] as number[];
  return Math.abs(first[0]! - last[0]!) < 1e-10 &&
    Math.abs(first[1]! - last[1]!) < 1e-10;
}

function polygonCoordinates(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0 && value.every(closedRing);
}

function validGeometry(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.type === "Polygon") return polygonCoordinates(value.coordinates);
  if (value.type === "MultiPolygon") {
    return Array.isArray(value.coordinates) &&
      value.coordinates.length > 0 &&
      value.coordinates.every(polygonCoordinates);
  }
  return false;
}

function attributionRequired(license: string): boolean {
  const id = license.toLowerCase();
  return id.includes("cc-by") || id.includes("cc by") ||
    id.includes("odbl") || id.includes("open data commons attribution");
}

function validateFeature(
  feature: unknown,
  sourceKey: string,
  sourceYearFrom: number,
  sourceYearTo: number,
): string | null {
  if (!isRecord(feature) || feature.type !== "Feature") return "Every item must be a GeoJSON Feature.";
  if (!isRecord(feature.properties)) return "Feature properties must be an object.";
  const p = feature.properties;
  const key = (v: unknown) => typeof v === "string" && v.trim().length > 0;

  if (p.sourceKey !== sourceKey) return "Feature sourceKey does not match the requested source.";
  if (!key(p.sourceFeatureKey) || !key(p.entityKey) || !key(p.canonicalName)) {
    return "sourceFeatureKey, entityKey, and canonicalName are required.";
  }
  if (!["country", "territory", "province", "municipality", "city", "other"].includes(String(p.entityType))) {
    return "Feature entityType is not supported.";
  }
  if (p.reviewStatus !== "verified") return "Feature must have independent reviewStatus=verified before staging.";
  if (!isRealDate(p.validFrom) || p.validFrom > TARGET_DATE) {
    return "Feature validFrom must be a real date on or before 1936-01-01.";
  }
  if (p.validTo !== undefined && p.validTo !== null) {
    if (!isRealDate(p.validTo) || p.validTo <= TARGET_DATE || p.validTo <= p.validFrom) {
      return "Feature validTo must be after the scenario date and validFrom.";
    }
  }
  if (!["dated_snapshot", "documented_change_history"].includes(String(p.temporalBasis))) {
    return "Only exact dated snapshots or documented change histories can be staged.";
  }
  if (!["surveyed", "reconstructed", "generalized"].includes(String(p.precisionStatus))) {
    return "Approximate or unknown precision cannot be staged.";
  }
  if (typeof p.confidence !== "number" || !Number.isFinite(p.confidence) || p.confidence < 0 || p.confidence > 1) {
    return "Confidence must be a number from 0 to 1.";
  }
  if (!Number.isInteger(p.sourceVintageYear) ||
      p.sourceVintageYear < sourceYearFrom ||
      p.sourceVintageYear > sourceYearTo) {
    return "sourceVintageYear must fall within the registered source coverage.";
  }
  if (p.temporalBasis === "dated_snapshot" && p.sourceVintageYear !== 1936) {
    return "A dated_snapshot must be a 1936 vintage.";
  }
  if (!validGeometry(feature.geometry)) {
    return "Geometry must be a closed, WGS84 Polygon or MultiPolygon.";
  }
  return null;
}

Deno.serve(async (request: Request): Promise<Response> => {
  const origin = request.headers.get("origin");

  if (request.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return response({ error: "origin_not_allowed" }, 403, null);
    }
    const headers = new Headers({
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type, x-retry-count, traceparent, tracestate, baggage",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin",
    });
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    return new Response("ok", { status: 200, headers });
  }

  if (request.method !== "POST") {
    return response({ error: "method_not_allowed" }, 405, origin);
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return response({ error: "origin_not_allowed" }, 403, null);
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !ANON_KEY) {
    return response({ error: "server_configuration_missing" }, 500, origin);
  }

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return response({ error: "authentication_required" }, 401, origin);
  }

  const bearerToken = authorization.slice("Bearer ".length).trim();
  if (!bearerToken) {
    return response({ error: "authentication_required" }, 401, origin);
  }

  const authClient = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(bearerToken);
  if (authError || !userData.user) {
    return response({ error: "invalid_session" }, 401, origin);
  }

  const canImport = userData.user.app_metadata?.historical_data_importer === true;
  if (!canImport) {
    return response({ error: "historical_importer_role_required" }, 403, origin);
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return response({ error: "payload_too_large", max_bytes: MAX_BODY_BYTES }, 413, origin);
  }

  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY_BYTES) {
    return response({ error: "payload_too_large", max_bytes: MAX_BODY_BYTES }, 413, origin);
  }

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return response({ error: "invalid_json" }, 400, origin);
  }

  if (!isRecord(body) || typeof body.sourceKey !== "string" || !body.sourceKey.trim()) {
    return response({ error: "sourceKey_is_required" }, 422, origin);
  }
  if (!isRecord(body.featureCollection) ||
      body.featureCollection.type !== "FeatureCollection" ||
      !Array.isArray(body.featureCollection.features)) {
    return response({ error: "featureCollection_is_invalid" }, 422, origin);
  }

  const features = body.featureCollection.features;
  if (features.length < 1 || features.length > MAX_FEATURES) {
    return response({ error: "feature_count_out_of_range", max_features: MAX_FEATURES }, 422, origin);
  }

  const sourceKey = body.sourceKey.trim();
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: source, error: sourceError } = await admin
    .from("historical_sources")
    .select("id,source_key,review_status,commercial_use_allowed,data_year_from,data_year_to,source_checksum_sha256,license_id,attribution_text")
    .eq("source_key", sourceKey)
    .maybeSingle();

  if (sourceError) {
    return response({ error: "source_lookup_failed", detail: sourceError.message }, 500, origin);
  }
  if (!source ||
      source.review_status !== "verified" ||
      source.commercial_use_allowed !== true ||
      typeof source.data_year_from !== "number" ||
      typeof source.data_year_to !== "number" ||
      source.data_year_from > 1936 ||
      source.data_year_to < 1936 ||
      !source.source_checksum_sha256) {
    return response({ error: "source_not_approved_for_1936_commercial_import" }, 403, origin);
  }
  if (attributionRequired(source.license_id) && !source.attribution_text?.trim()) {
    return response({ error: "source_attribution_missing" }, 422, origin);
  }

  const sourceFeatureKeys = new Set<string>();
  const entityKeys = new Set<string>();
  for (let index = 0; index < features.length; index += 1) {
    const validationError = validateFeature(
      features[index],
      sourceKey,
      source.data_year_from,
      source.data_year_to,
    );
    if (validationError) {
      return response({
        error: "historical_feature_rejected",
        feature_index: index,
        detail: validationError,
      }, 422, origin);
    }
    const properties = (features[index] as Record<string, unknown>).properties as Record<string, unknown>;
    const featureKey = String(properties.sourceFeatureKey);
    const entityKey = String(properties.entityKey);
    if (sourceFeatureKeys.has(featureKey) || entityKeys.has(entityKey)) {
      return response({
        error: "duplicate_feature_or_entity_key",
        feature_index: index,
      }, 422, origin);
    }
    sourceFeatureKeys.add(featureKey);
    entityKeys.add(entityKey);
  }

  const { data, error: importError } = await admin.rpc("import_historical_geojson_batch", {
    p_source_id: source.id,
    p_features: features,
  });

  if (importError) {
    const code = importError.code ?? "";
    const status = code.startsWith("22") || code.startsWith("23") ? 422 : 500;
    return response({ error: "historical_import_failed", detail: importError.message }, status, origin);
  }

  return response({
    ok: true,
    result: data,
    imported_by: userData.user.id,
    note: "Imported rows remain candidates until a separate review and release process approves them.",
  }, 200, origin);
});
