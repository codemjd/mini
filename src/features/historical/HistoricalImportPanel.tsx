import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/database.types";
import {
  validateHistoricalFeatureCollection,
  type HistoricalSourcePolicy,
} from "../../historical/geoJsonValidation";

type Client = SupabaseClient<Database>;
type SourceRow = Pick<
  Database["public"]["Tables"]["historical_sources"]["Row"],
  "source_key" | "license_id" | "commercial_use_allowed" | "review_status" |
  "data_year_from" | "data_year_to" | "attribution_text"
>;

interface ImportResult {
  result?: { imported_candidates?: unknown };
  detail?: string;
  error?: string;
}

export function HistoricalImportPanel({ client }: { client: Client }) {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [sourceKey, setSourceKey] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [featureCollection, setFeatureCollection] = useState<unknown>(null);
  const [loadingSources, setLoadingSources] = useState(true);
  const [readingFile, setReadingFile] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadSources = useCallback(async () => {
    setLoadingSources(true);
    setError("");
    const { data, error: queryError } = await client
      .from("historical_sources")
      .select("source_key,license_id,commercial_use_allowed,review_status,data_year_from,data_year_to,attribution_text")
      .order("title", { ascending: true })
      .limit(100);
    if (queryError) {
      setError(queryError.message);
      setSources([]);
    } else {
      const approved = (data ?? []).filter((row) =>
        row.review_status === "verified" && row.commercial_use_allowed
      );
      setSources(approved);
      if (!approved.some((row) => row.source_key === sourceKey)) {
        setSourceKey(approved[0]?.source_key ?? "");
      }
    }
    setLoadingSources(false);
  }, [client, sourceKey]);

  useEffect(() => { void loadSources(); }, [loadSources]);

  const sourcePolicies = useMemo(() => {
    const policies = new Map<string, HistoricalSourcePolicy>();
    for (const source of sources) {
      const reviewStatus =
        source.review_status === "verified" ? "verified" :
        source.review_status === "rejected" ? "rejected" : "candidate";
      policies.set(source.source_key, {
        sourceKey: source.source_key,
        licenseId: source.license_id,
        commercialUseAllowed: source.commercial_use_allowed,
        reviewStatus,
        ...(source.data_year_from !== null ? { dataYearFrom: source.data_year_from } : {}),
        ...(source.data_year_to !== null ? { dataYearTo: source.data_year_to } : {}),
        attributionText: source.attribution_text,
      });
    }
    return policies;
  }, [sources]);

  const report = useMemo(() => {
    if (!sourceKey || !featureCollection) return null;
    return validateHistoricalFeatureCollection(
      featureCollection,
      sourcePolicies,
      "1936-01-01",
      0.75,
    );
  }, [featureCollection, sourceKey, sourcePolicies]);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setError("");
    setMessage("");
    setFeatureCollection(null);
    setFile(null);
    if (!selected) return;
    if (selected.size > 5 * 1024 * 1024) {
      setError("حجم الملف يتجاوز 5 MiB.");
      event.target.value = "";
      return;
    }

    setReadingFile(true);
    try {
      const parsed: unknown = JSON.parse(await selected.text());
      setFeatureCollection(parsed);
      setFile(selected);
    } catch {
      setError("تعذّر قراءة JSON. تأكد أن الملف GeoJSON صالح.");
      event.target.value = "";
    } finally {
      setReadingFile(false);
    }
  }

  async function submitImport() {
    if (!sourceKey || !featureCollection || !report?.valid || !file) return;
    setImporting(true);
    setError("");
    setMessage("");
    try {
      const { data, error: invokeError } = await client.functions.invoke("import-historical-geojson", {
        body: { sourceKey, featureCollection },
      });
      if (invokeError) throw invokeError;
      const result = data as ImportResult | null;
      const imported = result?.result && typeof result.result === "object"
        ? (result.result as Record<string, unknown>).imported_candidates
        : undefined;
      setMessage(
        typeof imported === "number"
          ? `تم إدخال ${imported} سجلاً بحالة «مرشح للمراجعة».`
          : "اكتمل الاستيراد. السجلات تحتاج مراجعة مستقلة قبل الاعتماد.",
      );
      setFeatureCollection(null);
      setFile(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تعذّر استيراد الملف.");
    } finally {
      setImporting(false);
    }
  }

  return <section className="history-import-panel" aria-labelledby="history-import-heading">
    <div className="history-panel-heading">
      <div>
        <p className="eyebrow">أدوات المراجعين · استيراد جغرافي</p>
        <h2 id="history-import-heading">استيراد GeoJSON إلى منطقة المرشحين</h2>
        <p className="muted">هذه الأداة تظهر للحسابات التي تحمل صلاحية المستورد فقط. الإدخال لا يعني الاعتماد أو النشر.</p>
      </div>
      <button type="button" className="button button-quiet" onClick={() => void loadSources()} disabled={loadingSources}>
        تحديث المصادر
      </button>
    </div>

    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {message && <div className="form-message form-success" role="status">{message}</div>}

    <div className="history-import-fields">
      <label htmlFor="historical-source">المصدر التجاري المعتمد</label>
      <select id="historical-source" value={sourceKey} onChange={(event) => {
        setSourceKey(event.target.value);
        setFeatureCollection(null);
        setFile(null);
      }} disabled={loadingSources || importing}>
        <option value="">اختر مصدراً</option>
        {sources.map((source) => <option key={source.source_key} value={source.source_key}>
          {source.source_key} — {source.license_id}
        </option>)}
      </select>
      <label htmlFor="historical-geojson">ملف GeoJSON (حتى 5 MiB، وبحد أقصى 250 ميزة)</label>
      <input id="historical-geojson" type="file" accept=".geojson,.json,application/geo+json,application/json"
        onChange={(event) => void handleFile(event)} disabled={!sourceKey || importing || readingFile} />
    </div>

    {loadingSources ? <p className="history-import-muted">جارٍ تحميل المصادر المسموح بها…</p> :
      sources.length === 0 ? <p className="history-source-empty">
        لا يوجد مصدر مؤهل للاستيراد. سجّل المصدر وراجع ترخيصه ونطاقه الزمني واعتمده أولاً.
      </p> : null}

    {readingFile && <p className="history-import-muted">جارٍ قراءة الملف…</p>}
    {file && report && <div className={report.valid ? "history-import-report valid" : "history-import-report invalid"}>
      <div className="history-import-report-top">
        <strong>{file.name}</strong>
        <span>{report.acceptedFeatureCount} / {report.featureCount} ميزة سليمة</span>
      </div>
      <p>{report.valid ? "اجتاز الفحص المحلي الأولي." : `عدد الملاحظات: ${report.issues.length}`}</p>
      {!report.valid && <ul>
        {report.issues.slice(0, 8).map((item, index) => <li key={index}>
          <code>{item.code}</code> — {item.message}
        </li>)}
      </ul>}
      <p className="history-import-muted">فحص الخادم وPostGIS سيعيدان التحقق. كل سجل مستورد يبدأ بحالة مرشح للمراجعة.</p>
    </div>}

    <button type="button" className="button button-primary history-import-submit"
      onClick={() => void submitImport()} disabled={!report?.valid || importing || !file || !sourceKey}>
      {importing ? "جارٍ إدخال الدفعة…" : "فحص الخادم وإدخال المرشحين"}
    </button>
  </section>;
}
