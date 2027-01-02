import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./lib/database.types";
import { isSupabaseConfigured, supabase } from "./lib/supabaseClient";
import { captureEvent, identifyUser, resetUser } from "./lib/analytics";
import { HistoricalReadinessPanel } from "./features/historical/HistoricalReadinessPanel";
import { HistoricalImportPanel } from "./features/historical/HistoricalImportPanel";
import { PublishedScenarioMap } from "./features/historical/PublishedScenarioMap";

type Client = SupabaseClient<Database>;
type CampaignSummary = Pick<
  Database["public"]["Tables"]["campaigns"]["Row"],
  "id" | "title" | "scenario_key" | "current_sim_date" | "current_tick" | "last_completed_tick" | "status" | "updated_at"
>;

function AuthPanel({ client }: { client: Client }) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (mode === "sign-in") {
        const { error: authError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        captureEvent("auth_completed", { auth_method: "password" });
        setMessage("تم تسجيل الدخول.");
      } else {
        const { data, error: authError } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        if (data.session) {
          captureEvent("auth_completed", { auth_method: "password", account_created: true });
        } else {
          captureEvent("auth_signup_requested", { auth_method: "password" });
        }
        setMessage(
          data.session
            ? "تم إنشاء الحساب وتسجيل الدخول."
            : "أُرسل طلب إنشاء الحساب. تحقق من بريدك لإكمال التفعيل إن كان تأكيد البريد مطلوباً.",
        );
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تعذّر إكمال طلب الحساب.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-heading">
      <div className="auth-emblem" aria-hidden="true">✦</div>
      <p className="eyebrow">بوابة القيادة · 1936</p>
      <h1 id="auth-heading">{mode === "sign-in" ? "تسجيل الدخول" : "إنشاء حساب"}</h1>
      <p className="muted auth-intro">
        {mode === "sign-in"
          ? "سجّل الدخول للوصول إلى حملاتك المحفوظة."
          : "أنشئ حساباً لحفظ حملاتك ومتابعتها على أجهزتك."}
      </p>
      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        <label htmlFor="auth-email">البريد الإلكتروني</label>
        <input
          id="auth-email" type="email" value={email} required maxLength={254}
          autoComplete="email" inputMode="email" placeholder="name@example.com"
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor="auth-password">كلمة المرور</label>
        <input
          id="auth-password" type="password" value={password} required minLength={8}
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          placeholder="٨ أحرف على الأقل"
          onChange={(event) => setPassword(event.target.value)}
        />
        {error && <p className="form-message form-error" role="alert">{error}</p>}
        {message && <p className="form-message form-success" role="status">{message}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={busy}>
          {busy ? "جارٍ التحقق…" : mode === "sign-in" ? "دخول إلى القيادة" : "إنشاء الحساب"}
        </button>
      </form>
      <div className="auth-switch">
        <span className="muted">{mode === "sign-in" ? "ليس لديك حساب؟" : "لديك حساب بالفعل؟"}</span>
        <button
          type="button" className="text-button"
          onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setMessage(""); setError(""); }}
        >
          {mode === "sign-in" ? "إنشاء حساب" : "تسجيل الدخول"}
        </button>
      </div>
      <p className="auth-footnote">لا نطلب رقم هاتف أو بيانات شخصية إضافية في هذه الشاشة.</p>
    </section>
  );
}

function CampaignDashboard({ client }: { client: Client }) {
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await client
      .from("campaigns")
      .select("id,title,scenario_key,current_sim_date,current_tick,last_completed_tick,status,updated_at")
      .order("updated_at", { ascending: false })
      .limit(30);
    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }
    setCampaigns(data ?? []);
    captureEvent("campaign_list_viewed", { campaign_count: (data ?? []).length });
    setLoading(false);
  }, [client]);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <section className="dashboard-grid" aria-label="لوحة الحملات">
      <div className="dashboard-main">
        <div className="section-heading">
          <div><p className="eyebrow">مركز الحملات</p><h2>حملاتك المحفوظة</h2></div>
          <button type="button" className="button button-quiet" onClick={() => void refresh()} disabled={loading}>
            {loading ? "جارٍ التحديث…" : "تحديث القائمة"}
          </button>
        </div>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        {loading ? (
          <div className="empty-panel"><span className="loading-mark" /> جارٍ تحميل الحملات…</div>
        ) : campaigns.length === 0 ? (
          <div className="empty-panel">
            <div className="empty-icon" aria-hidden="true">⌑</div>
            <h3>لا توجد حملات محفوظة بعد</h3>
            <p>سيظهر هنا سجل حملاتك بعد تهيئة أول حملة ببياناتها التاريخية.</p>
          </div>
        ) : (
          <div className="campaign-list">
            {campaigns.map((campaign) => (
              <article className="campaign-card" key={campaign.id}>
                <div className="campaign-card-top">
                  <div className="campaign-symbol" aria-hidden="true">◈</div>
                  <span className={campaign.status === "active" ? "status status-active" : "status"}>
                    {campaign.status === "active" ? "نشطة" : campaign.status}
                  </span>
                </div>
                <h3>{campaign.title}</h3>
                <p className="muted campaign-date">التاريخ المحاكى: {campaign.current_sim_date}</p>
                <div className="campaign-meta">
                  <span>الشهر المكتمل <strong>{campaign.last_completed_tick}</strong></span>
                  <span>السيناريو <strong>{campaign.scenario_key}</strong></span>
                </div>
                <p className="campaign-id">معرّف الحملة: {campaign.id.slice(0, 8)}…</p>
              </article>
            ))}
          </div>
        )}
      </div>
      <aside className="dashboard-aside">
        <div className="readiness-card">
          <p className="eyebrow">حالة التطوير</p>
          <h3>تهيئة البيانات التاريخية</h3>
          <p>قاعدة الحفظ والمصادقة جاهزتان. بدء محاكاة جديدة ينتظر اعتماد بيانات الدول والحدود الإدارية لعام 1936.</p>
          <div className="readiness-row"><span className="readiness-dot ready" /> المصادقة والحسابات</div>
          <div className="readiness-row"><span className="readiness-dot ready" /> حفظ الحملات الذرّي</div>
          <div className="readiness-row"><span className="readiness-dot pending" /> بيانات أوروبا 1936</div>
          <div className="readiness-row"><span className="readiness-dot pending" /> ربط الخريطة التفاعلية</div>
          <button type="button" className="button button-disabled" disabled>
            بدء حملة جديدة — غير متاح بعد
          </button>
        </div>
        <div className="integrity-note">
          <span aria-hidden="true">◎</span>
          <p>لن تُنشأ حملة فارغة أو تُعرض حدود حديثة على أنها حدود تاريخية.</p>
        </div>
      </aside>
    </section>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return; }
    let mounted = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (nextSession) identifyUser(nextSession.user.id);
      else if (event === "SIGNED_OUT") resetUser();
      if (mounted) { setSession(nextSession); setAuthLoading(false); }
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setAuthError(error.message);
      setSession(data.session);
      if (data.session) identifyUser(data.session.user.id);
      setAuthLoading(false);
    });
    return () => { mounted = false; subscription.unsubscribe(); };
  }, []);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <main className="app-backdrop">
        <section className="setup-card">
          <div className="auth-emblem" aria-hidden="true">✦</div>
          <p className="eyebrow">الإعداد الأولي</p>
          <h1>اربط بوابة Supabase</h1>
          <p className="muted">أضف عنوان المشروع ومفتاح النشر العام إلى ملف .env.local لتفعيل الحسابات والحملات.</p>
          <pre className="env-code">VITE_SUPABASE_URL=عنوان_مشروعك{"\n"}VITE_SUPABASE_PUBLISHABLE_KEY=مفتاح_النشر_العام</pre>
          <p className="auth-footnote">لا تضع مفتاح service_role أو أي مفتاح سري في متغير يبدأ بـ VITE_.</p>
        </section>
      </main>
    );
  }

  if (authLoading) {
    return <main className="app-backdrop"><div className="empty-panel auth-loading"><span className="loading-mark" /> جارٍ استعادة جلسة الدخول…</div></main>;
  }

  if (!session) {
    return (
      <main className="app-backdrop">
        <header className="brand-header"><div className="brand-mark" aria-hidden="true">✦</div><span>استراتيجية <strong>1936</strong></span></header>
        <AuthPanel client={supabase} />
        {authError && <p className="form-message form-error">{authError}</p>}
        <p className="app-copyright">مشروع تطوير مستقل · نسخة أولية</p>
      </main>
    );
  }

  const client = supabase;

  async function signOut() {
    setAuthError("");
    const { error } = await client.auth.signOut();
    if (error) setAuthError(error.message);
    else resetUser();
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">✦</div>
          <div><span>استراتيجية</span><strong>1936</strong></div>
        </div>
        <div className="user-area">
          <span className="user-email">{session.user.email}</span>
          <button type="button" className="button button-quiet" onClick={() => void signOut()}>تسجيل الخروج</button>
        </div>
      </header>

      <section className="welcome-strip">
        <div>
          <p className="eyebrow">أوروبا · السيناريو الأول</p>
          <h1>مركز القيادة الاستراتيجية</h1>
          <p className="muted">١ يناير ١٩٣٦ — تهيئة الحملة والبيانات التاريخية</p>
        </div>
        <div className="date-seal"><span>يناير</span><strong>٠١</strong><small>١٩٣٦</small></div>
      </section>

      {authError && <div className="notice notice-error">{authError}</div>}
      <div className="overview-metrics">
        <article className="metric-card"><span>المحرك الشهري</span><strong>جاهز تقنياً</strong><small>حسابات حتمية أولية</small></article>
        <article className="metric-card"><span>حفظ الحملة</span><strong>متصل بالقاعدة</strong><small>تحديث ذري مع سجل أحداث</small></article>
        <article className="metric-card"><span>بيانات الخريطة</span><strong>قيد التحقق</strong><small>لا حدود تاريخية معتمدة بعد</small></article>
      </div>
      <CampaignDashboard client={client} />
      <HistoricalReadinessPanel client={client} />
      <PublishedScenarioMap client={client} />
      {session.user.app_metadata?.historical_data_importer === true && <HistoricalImportPanel client={client} />}
      <footer className="app-footer">
        <span>استراتيجية 1936 · واجهة تطويرية</span>
        <span>لا توجد محاكاة نشطة حتى اعتماد البيانات</span>
      </footer>
    </main>
  );
}

export default App;