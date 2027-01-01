import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/database.types";

type Client = SupabaseClient<Database>;
type SourceRow = Pick<Database["public"]["Tables"]["historical_sources"]["Row"],
  "id" | "source_key" | "title" | "publisher" | "license_id">;
type ReleaseRow = Pick<Database["public"]["Tables"]["scenario_releases"]["Row"],
  "id" | "release_key" | "scenario_date" | "state_schema_version" | "status" | "published_at">;

interface Snapshot {
  sources: SourceRow[];
  releases: ReleaseRow[];
  entities: number;
  boundaries: number;
  provinces: number;
  countries: number;
}

const EMPTY: Snapshot = {
  sources: [], releases: [], entities: 0, boundaries: 0, provinces: 0, countries: 0,
};

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="history-metric">
    <span>{label}</span><strong>{value}</strong><small>{note}</small>
  </article>;
}

export function HistoricalReadinessPanel({ client }: { client: Client }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkedAt, setCheckedAt] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const [sources, releases, entities, boundaries, provinces, countries] = await Promise.all([
      client.from("historical_sources")
        .select("id,source_key,title,publisher,license_id")
        .order("title", { ascending: true }).limit(50),
      client.from("scenario_releases")
        .select("id,release_key,scenario_date,state_schema_version,status,published_at")
        .order("published_at", { ascending: false }).limit(20),
      client.from("historical_entities").select("id", { count: "exact", head: true }),
      client.from("historical_boundaries").select("id", { count: "exact", head: true }),
      client.from("scenario_release_members")
        .select("entity_id", { count: "exact", head: true }).eq("member_role", "province"),
      client.from("scenario_release_members")
        .select("entity_id", { count: "exact", head: true }).eq("member_role", "playable_country"),
    ]);
    const firstError = sources.error ?? releases.error ?? entities.error ??
      boundaries.error ?? provinces.error ?? countries.error;
    if (firstError) {
      setError(firstError.message);
      setLoading(false);
      return;
    }
    setSnapshot({
      sources: sources.data ?? [],
      releases: releases.data ?? [],
      entities: entities.count ?? 0,
      boundaries: boundaries.count ?? 0,
      provinces: provinces.count ?? 0,
      countries: countries.count ?? 0,
    });
    setCheckedAt(new Date().toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" }));
    setLoading(false);
  }, [client]);

  useEffect(() => { void refresh(); }, [refresh]);

  const published = snapshot.releases.find((release) => release.status === "published");

  return <section className="history-panel" aria-labelledby="history-heading">
    <div className="history-panel-heading">
      <div>
        <p className="eyebrow">سجل البيانات التاريخية · Supabase</p>
        <h2 id="history-heading">جاهزية عالم 1936</h2>
        <p className="muted">الأرقام التالية تقرأ من قاعدة البيانات وتخضع لصلاحيات المستخدم وإصدار السيناريو المنشور.</p>
      </div>
      <button type="button" className="button button-quiet" onClick={() => void refresh()} disabled={loading}>
        {loading ? "جارٍ الفحص…" : "إعادة الفحص"}
      </button>
    </div>

    {error && <div className="notice notice-error" role="alert">{error}</div>}

    <div className="history-metrics">
      <Metric label="مصادر موثقة تجارياً" value={loading ? "…" : String(snapshot.sources.length)} note="مصادر اجتازت مراجعة الترخيص" />
      <Metric label="كيانات منشورة" value={loading ? "…" : String(snapshot.entities)} note="دول وأقاليم ووحدات إدارية" />
      <Metric label="حدود جغرافية" value={loading ? "…" : String(snapshot.boundaries)} note="مضلعات ضمن إصدار منشور" />
      <Metric label="مقاطعات في الإصدار" value={loading ? "…" : String(snapshot.provinces)} note="شرط النشر الأدنى: 150" />
    </div>

    <div className="history-status-row">
      <div>
        <span className={published ? "history-indicator ready" : "history-indicator pending"} />
        <strong>{published ? "يوجد إصدار بيانات منشور" : "لا يوجد إصدار 1936 منشور بعد"}</strong>
      </div>
      <span className="history-updated">{checkedAt ? `آخر فحص: ${checkedAt}` : "لم يكتمل الفحص بعد"}</span>
    </div>

    {published ? <div className="history-release-card">
      <div>
        <strong>{published.release_key}</strong>
        <p className="muted">{published.scenario_date} · مخطط الحالة {published.state_schema_version} · {snapshot.countries} دولة</p>
      </div>
      <span className="status status-active">منشور</span>
    </div> : <div className="history-empty">
      <strong>بوابة النشر لم تُفتح بعد</strong>
      <p>النشر يتطلب مصدراً تجارياً موثقاً، وصحة هندسية، وصلاحية زمنية تغطي 1 يناير 1936، ومراجعة 150 مقاطعة على الأقل. لم تُحمّل بيانات حدود إلى القاعدة بعد.</p>
    </div>}

    <div className="history-source-list">
      <div className="history-subheading"><strong>المصادر المؤهلة حالياً</strong><span>{snapshot.sources.length} مصدر</span></div>
      {snapshot.sources.length ? snapshot.sources.map((source) => <article className="history-source-row" key={source.id}>
        <div><strong>{source.title}</strong><p className="muted">{source.publisher || source.source_key}</p></div>
        <span className="history-license">{source.license_id}</span>
      </article>) : <p className="history-source-empty">
        لا توجد مصادر تجارية معتمدة في السجل حتى الآن. تبقى المصادر المرشحة خارج واجهة اللعبة حتى مراجعة الترخيص والتغطية الزمنية.
      </p>}
    </div>
    <p className="history-footnote">القيم المفقودة لا تتحول إلى أصفار تاريخية، والحدود الحديثة أو التقريبية لا تُعرض على أنها حدود 1936.</p>
  </section>;
}
