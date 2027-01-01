import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/database.types";
import type { GeoFeature } from "../../map/geoProjection";
import { mountGeoJsonMap } from "../../map/pixiGeoRenderer";
import { buildPublishedMapFeatures } from "../../historical/publishedScenarioMap";

type Client = SupabaseClient<Database>;
type ReleaseRow = Pick<
  Database["public"]["Tables"]["scenario_releases"]["Row"],
  "id" | "release_key" | "scenario_date" | "state_schema_version"
>;

export function PublishedScenarioMap({ client }: { client: Client }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const destroyRef = useRef<(() => void) | null>(null);
  const [release, setRelease] = useState<ReleaseRow | null>(null);
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [selected, setSelected] = useState<GeoFeature | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mapError, setMapError] = useState("");

  const loadPublishedMap = useCallback(async () => {
    setLoading(true);
    setError("");
    setMapError("");
    setSelected(null);
    setFeatures([]);

    const releaseResult = await client
      .from("scenario_releases")
      .select("id,release_key,scenario_date,state_schema_version")
      .eq("scenario_key", "europe_1936")
      .eq("scenario_date", "1936-01-01")
      .eq("status", "published")
      .maybeSingle();

    if (releaseResult.error) {
      setError(releaseResult.error.message);
      setRelease(null);
      setLoading(false);
      return;
    }
    if (!releaseResult.data) {
      setRelease(null);
      setLoading(false);
      return;
    }

    const currentRelease = releaseResult.data;
    setRelease(currentRelease);

    const membersResult = await client
      .from("scenario_release_members")
      .select("entity_id,boundary_id,member_role")
      .eq("release_id", currentRelease.id)
      .in("member_role", ["playable_country", "province"]);

    if (membersResult.error) {
      setError(membersResult.error.message);
      setLoading(false);
      return;
    }

    const members = membersResult.data ?? [];
    const boundaryIds = [...new Set(
      members
        .map((member) => member.boundary_id)
        .filter((id): id is string => id !== null),
    )];
    const entityIds = [...new Set(members.map((member) => member.entity_id))];

    if (boundaryIds.length === 0 || entityIds.length === 0) {
      setFeatures([]);
      setLoading(false);
      return;
    }

    const [boundariesResult, entitiesResult] = await Promise.all([
      client
        .from("historical_boundaries")
        .select("id,entity_id,boundary_key,geometry_geojson")
        .in("id", boundaryIds)
        .eq("review_status", "verified"),
      client
        .from("historical_entities")
        .select("id,entity_type,canonical_key,name_en,name_ar")
        .in("id", entityIds)
        .eq("review_status", "verified"),
    ]);

    const firstError = boundariesResult.error ?? entitiesResult.error;
    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }

    setFeatures(buildPublishedMapFeatures(
      boundariesResult.data ?? [],
      entitiesResult.data ?? [],
    ));
    setLoading(false);
  }, [client]);

  useEffect(() => {
    void loadPublishedMap();
  }, [loadPublishedMap]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || features.length === 0) return;

    let cancelled = false;
    let destroy: (() => void) | null = null;
    setMapError("");

    void mountGeoJsonMap(host, features, {
      fillColor: 0x526a56,
      borderColor: 0xcbb47d,
      borderWidth: 1.1,
      backgroundColor: 0x14201c,
      minZoom: 0.65,
      maxZoom: 4,
      onFeatureSelect: (feature) => setSelected(feature),
    }).then((cleanup) => {
      if (cancelled) {
        cleanup();
        return;
      }
      destroy = cleanup;
      destroyRef.current = cleanup;
    }).catch((caught: unknown) => {
      if (!cancelled) {
        setMapError(caught instanceof Error ? caught.message : "تعذّر تشغيل عارض الخريطة.");
      }
    });

    return () => {
      cancelled = true;
      destroy?.();
      if (destroyRef.current === destroy) destroyRef.current = null;
    };
  }, [features]);

  useEffect(() => () => {
    destroyRef.current?.();
    destroyRef.current = null;
  }, []);

  const selectedNameValue = selected?.properties?.nameAr ??
    selected?.properties?.nameEn ??
    selected?.properties?.canonicalKey;
  const selectedName = typeof selectedNameValue === "string" ? selectedNameValue : null;

  return (
    <section className="published-map-panel" aria-labelledby="published-map-heading">
      <div className="published-map-heading">
        <div>
          <p className="eyebrow">الخريطة الجغرافية · PixiJS / PostGIS</p>
          <h2 id="published-map-heading">خريطة السيناريو المنشور</h2>
          <p className="muted">
            تُحمّل الحدود من إصدار 1936 المعتمد فقط. التفاعل والتكبير يعملان على البيانات المنشورة، وليس على نموذج تجريبي.
          </p>
        </div>
        <button type="button" className="button button-quiet" onClick={() => void loadPublishedMap()} disabled={loading}>
          {loading ? "جارٍ تحميل الخريطة…" : "تحديث الخريطة"}
        </button>
      </div>

      {error && <div className="notice notice-error" role="alert">{error}</div>}

      {loading ? (
        <div className="published-map-empty"><span className="loading-mark" /> جارٍ البحث عن إصدار تاريخي منشور…</div>
      ) : !release ? (
        <div className="published-map-empty">
          <div className="published-map-emblem" aria-hidden="true">⌖</div>
          <strong>لا توجد خريطة 1936 منشورة بعد</strong>
          <p>لن نعرض حدوداً حديثة أو تقريبية على أنها حدود تاريخية. ستظهر الخريطة هنا بعد اعتماد إصدار يحتوي على الدول والمقاطعات الموثقة.</p>
        </div>
      ) : features.length === 0 ? (
        <div className="published-map-empty">
          <strong>الإصدار المنشور لا يحتوي على حدود قابلة للرسم</strong>
          <p>الإصدار: {release.release_key} · {release.scenario_date}</p>
        </div>
      ) : (
        <>
          <div className="published-map-stage" ref={hostRef} />
          <div className="published-map-meta">
            <span>الإصدار: {release.release_key}</span>
            <span>{features.length} مضلعاً منشوراً</span>
            {selectedName && <strong>المحدد: {String(selectedName)}</strong>}
          </div>
        </>
      )}

      {mapError && <div className="notice notice-error" role="alert">{mapError}</div>}
      <p className="published-map-footnote">
        مصدر البيانات: إصدار منشور في Supabase. لا توجد طبقة جغرافية معتمدة حتى الآن؛ لذلك تبقى مساحة الخريطة فارغة عمداً.
      </p>
    </section>
  );
}
