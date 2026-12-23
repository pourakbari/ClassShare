"use client";

import { useEffect, useState } from "react";
import "./admin.css";

type Resource = { $id: string; title?: string; file_name?: string; uploader_id?: string; created_at?: string; is_published?: boolean };
type User = { $id: string; name?: string; email?: string; status?: boolean; registration?: number };

export default function AdminPage() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<"resources" | "users">("resources");
  const [resources, setResources] = useState<Resource[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function load(kind = tab) {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/" + kind, { cache: "no-store" });
      const data = await response.json();
      if (response.status === 401) { setAuthenticated(false); return; }
      if (!response.ok) throw new Error(data.error || "خطا در دریافت اطلاعات");
      if (kind === "resources") setResources(data.rows || []); else setUsers(data.users || []);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" }).then(r => r.json()).then(data => setConfigured(Boolean(data.configured))).catch(() => setConfigured(false));
    fetch("/api/admin/resources", { cache: "no-store" }).then(async r => { if (r.ok) { setAuthenticated(true); const d = await r.json(); setResources(d.rows || []); } }).catch(() => {});
  }, []);

  useEffect(() => { if (authenticated) void load(tab); }, [authenticated, tab]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ورود ناموفق بود");
      setAuthenticated(true); setPassword("");
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function remove(kind: "resources" | "users", id: string, label: string) {
    if (!window.confirm("«" + label + "» حذف شود؟ این عملیات قابل بازگشت نیست.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/" + kind, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "حذف انجام نشد");
      await load(kind);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function logout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    setAuthenticated(false); setResources([]); setUsers([]);
  }

  if (configured === null) return <main className="adminShell"><p>در حال بررسی تنظیمات پنل...</p></main>;
  if (!configured) return <main className="adminShell"><section className="adminLogin"><div className="adminLogo">CS</div><h1>پنل مدیریت ClassShare</h1><p>برای فعال‌سازی پنل، متغیرهای محرمانه‌ی سرور را در Vercel تنظیم کن.</p><code>ADMIN_PASSWORD</code><code>ADMIN_SESSION_SECRET</code><code>APPWRITE_API_KEY</code><p className="adminHint">پس از افزودن این سه متغیر، یک‌بار پروژه را مجدداً Deploy کن.</p><a href="https://vercel.com/dashboard">رفتن به Vercel ↗</a></section></main>;
  if (!authenticated) return <main className="adminShell"><form className="adminLogin" onSubmit={login}><a className="adminBack" href="/">← بازگشت به سایت</a><div className="adminLogo">CS</div><span className="adminEyebrow">PRIVATE CONTROL CENTER</span><h1>مدیریت ClassShare</h1><p>برای ورود، رمز اختصاصی مدیر را وارد کن.</p><input autoFocus type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="رمز مدیریت" required /><button disabled={busy || !password}>{busy ? "در حال ورود..." : "ورود امن به پنل"}</button>{error && <div className="adminError">{error}</div>}</form></main>;

  return <main className="adminShell"><header className="adminHeader"><div><span className="adminEyebrow">CLASS SHARE / ADMIN</span><h1>مرکز مدیریت</h1><p>کنترل منابع و حساب‌های کاربری</p></div><div className="adminHeadActions"><a href="/">مشاهده سایت ↗</a><button onClick={logout}>خروج امن</button></div></header>
    <section className="adminStats"><article><span>منابع بارگذاری‌شده</span><strong>{resources.length}</strong></article><article><span>کاربران نمایش‌داده‌شده</span><strong>{users.length}</strong></article><article><span>دسترسی</span><strong>مدیر کل</strong></article></section>
    <nav className="adminTabs"><button className={tab === "resources" ? "active" : ""} onClick={() => setTab("resources")}>مدیریت منابع</button><button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>مدیریت کاربران</button></nav>
    {error && <div className="adminError">{error}</div>}
    <section className="adminTableWrap"><div className="adminTableTitle"><h2>{tab === "resources" ? "همه منابع" : "حساب‌های کاربری"}</h2><button onClick={() => load()} disabled={busy}>{busy ? "در حال بارگذاری..." : "به‌روزرسانی ↻"}</button></div>
      {tab === "resources" ? <div className="adminList">{resources.map(item => <article className="adminRow" key={item.$id}><div><strong>{item.title || "بدون عنوان"}</strong><small>{item.file_name || "بدون فایل"} · شناسه: {item.$id}</small></div><button className="danger" disabled={busy} onClick={() => remove("resources", item.$id, item.title || "این منبع")}>حذف منبع</button></article>)}{!resources.length && <p className="adminEmpty">منبعی برای نمایش وجود ندارد.</p>}</div> : <div className="adminList">{users.map(item => <article className="adminRow" key={item.$id}><div><strong>{item.name || "بدون نام"}</strong><small>{item.email || "بدون ایمیل"} · {item.status ? "فعال" : "غیرفعال"}</small></div><button className="danger" disabled={busy} onClick={() => remove("users", item.$id, item.email || item.name || "این کاربر")}>حذف کاربر</button></article>)}{!users.length && <p className="adminEmpty">کاربری برای نمایش وجود ندارد.</p>}</div>}
    </section>
    <p className="adminFootnote">عملیات حذف دائمی است. پیش از حذف، نام و شناسه‌ی موردنظر را بررسی کن.</p>
  </main>;
}
