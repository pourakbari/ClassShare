"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Resource = {
  id: string; title: string; description?: string | null; subject?: string | null;
  grade?: string | null; file_path?: string | null; created_at?: string;
};

const categories = ["همه", "ریاضی", "فیزیک", "شیمی", "ادبیات", "زبان", "سایر"];

export default function Home() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("همه");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("ریاضی");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function loadResources() {
    if (!supabase) return;
    const { data } = await supabase.from("resources").select("*").eq("is_published", true).order("created_at", { ascending: false });
    if (data) setResources(data as Resource[]);
  }

  useEffect(() => {
    loadResources();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user.email ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user.email ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  const filtered = useMemo(() => resources.filter(r => {
    const matchesText = [r.title, r.description, r.subject, r.grade].some(v => v?.toLowerCase().includes(search.toLowerCase()));
    return matchesText && (category === "همه" || r.subject === category);
  }), [resources, search, category]);

  async function authenticate(signUp: boolean) {
    if (!supabase) return setMessage("اتصال دیتابیس تنظیم نشده است.");
    setBusy(true); setMessage("");
    const result = signUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    setMessage(result.error?.message ?? (signUp ? "ثبت‌نام انجام شد؛ ایمیل خود را بررسی کن." : "ورود موفق بود."));
    if (!result.error && !signUp) setAuthOpen(false);
  }

  async function publish() {
    if (!supabase || !file || !title.trim()) return setMessage("عنوان و فایل را وارد کن.");
    const { data: { user: current } } = await supabase.auth.getUser();
    if (!current) return setMessage("ابتدا وارد حساب کاربری شو.");
    setBusy(true); setMessage("");
    const safeName = file.name.replace(/[^\p{L}\p{N}._-]/gu, "_");
    const path = current.id + "/" + Date.now() + "-" + safeName;
    const uploaded = await supabase.storage.from("classshare-resources").upload(path, file);
    if (uploaded.error) { setBusy(false); return setMessage(uploaded.error.message); }
    const inserted = await supabase.from("resources").insert({
      title: title.trim(), subject, description: description.trim(), file_path: path,
      uploader_id: current.id, is_published: true
    });
    setBusy(false);
    if (inserted.error) return setMessage(inserted.error.message);
    setUploadOpen(false); setTitle(""); setDescription(""); setFile(null); await loadResources();
  }

  async function download(path?: string | null) {
    if (!supabase || !path) return;
    const { data, error } = await supabase.storage.from("classshare-resources").download(path);
    if (error || !data) return setMessage("دریافت فایل انجام نشد.");
    const url = URL.createObjectURL(data); const a = document.createElement("a");
    a.href = url; a.download = path.split("/").pop() || "resource"; a.click(); URL.revokeObjectURL(url);
  }

  return <main>
    <nav className="nav"><a className="brand" href="/">Class<span>Share</span></a><div className="navActions">
      {user ? <><span className="userEmail">{user}</span><button className="ghost" onClick={() => supabase?.auth.signOut()}>خروج</button></> : <button className="ghost" onClick={() => setAuthOpen(true)}>ورود / ثبت‌نام</button>}
      <button className="primary small" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ انتشار منبع</button>
    </div></nav>
    <section className="hero"><div className="heroText"><div className="eyebrow">یادگیری، باهم بهتره</div>
      <h1>دانشت رو به اشتراک بذار.<br/><em>از دیگران یاد بگیر.</em></h1>
      <p>جزوه‌ها، نمونه‌سؤال‌ها و منابع آموزشی مفید رو پیدا کن یا چیزهایی که بلدی با بقیه به اشتراک بذار.</p>
      <div className="heroActions"><button className="primary" onClick={() => document.getElementById("library")?.scrollIntoView({behavior:"smooth"})}>مشاهده منابع <span>←</span></button><button className="secondary" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ انتشار منبع</button></div>
    </div><div className="heroArt"><div className="artCircle"></div><div className="floating note">✎ <b>جزوه‌های کاربردی</b><small>یادگیری جمعی</small></div><div className="floating stat"><strong>{resources.length.toLocaleString("fa-IR")}</strong><small>منبع آموزشی</small></div><div className="book">C<span>S</span></div></div></section>
    <section className="library" id="library"><div className="sectionHead"><div><div className="eyebrow">کتابخانه جمعی</div><h2>منابع آموزشی</h2><p>چیزی که دنبالش هستی رو پیدا کن.</p></div><span className="count">{filtered.length.toLocaleString("fa-IR")} منبع</span></div>
      <div className="filters"><div className="search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جست‌وجوی جزوه، درس یا موضوع..." /></div><div className="chips">{categories.map(c=><button key={c} className={category===c?"chip active":"chip"} onClick={()=>setCategory(c)}>{c}</button>)}</div></div>
      {!supabase && <div className="notice">برای فعال‌شدن منابع، متغیرهای اتصال Supabase را در تنظیمات محیطی پروژه وارد کن.</div>}
      {message && <div className="notice">{message}</div>}
      <div className="resourceGrid">{filtered.map((r,i)=><article className="resource" key={r.id}><div className="resourceTop"><span className="fileIcon">{["▤","∑","⌘","✧"][i%4]}</span><span className="tag">{r.subject || "عمومی"}</span></div><h3>{r.title}</h3><p>{r.description || "منبعی برای یادگیری و مرور بهتر."}</p><div className="resourceFoot"><span>{r.grade || "منبع آموزشی"}</span><button onClick={()=>download(r.file_path)}>دریافت فایل ↙</button></div></article>)}
      {!filtered.length && <div className="empty"><div>◌</div><h3>هنوز منبعی پیدا نشد</h3><p>با تغییر جست‌وجو یا فیلترها دوباره امتحان کن.</p><button className="secondary" onClick={()=>{setSearch("");setCategory("همه")}}>پاک‌کردن فیلترها</button></div>}</div>
    </section>
    <footer><a className="brand" href="/">Class<span>Share</span></a><span>دانش وقتی به اشتراک گذاشته می‌شه، ارزشمندتره.</span><small>© {new Date().getFullYear()} ClassShare</small></footer>
    {authOpen && <div className="overlay" onClick={()=>setAuthOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setAuthOpen(false)}>×</button><div className="eyebrow">به جمع ما بپیوند</div><h2>ورود به ClassShare</h2><input type="email" placeholder="ایمیل" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" placeholder="رمز عبور (حداقل ۶ کاراکتر)" value={password} onChange={e=>setPassword(e.target.value)}/><button className="primary full" disabled={busy} onClick={()=>authenticate(false)}>ورود</button><button className="secondary full" disabled={busy} onClick={()=>authenticate(true)}>ساخت حساب کاربری</button>{message && <p className="formMessage">{message}</p>}</div></div>}
    {uploadOpen && <div className="overlay" onClick={()=>setUploadOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setUploadOpen(false)}>×</button><div className="eyebrow">به اشتراک بگذار</div><h2>انتشار منبع جدید</h2><input placeholder="عنوان منبع" value={title} onChange={e=>setTitle(e.target.value)}/><select value={subject} onChange={e=>setSubject(e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select><textarea placeholder="توضیح کوتاه (اختیاری)" value={description} onChange={e=>setDescription(e.target.value)}/><label className="filePick">انتخاب فایل (حداکثر ۲۰ مگابایت)<input type="file" onChange={e=>setFile(e.target.files?.[0] || null)}/></label><button className="primary full" disabled={busy} onClick={publish}>{busy?"در حال انتشار...":"انتشار منبع"}</button>{message && <p className="formMessage">{message}</p>}</div></div>}
  </main>;
}