"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Resource = {
  id: string; title: string; description?: string | null; subject?: string | null;
  grade_level?: string | null; resource_type?: string | null; file_path?: string | null; file_name?: string | null; file_size?: number | null; created_at?: string;
};

const categories = ["همه", "ریاضی", "فیزیک", "شیمی", "ادبیات", "زبان", "سایر"];

export default function Home() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("همه");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("ریاضی");
  const [resourceType, setResourceType] = useState("جزوه");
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
    const matchesText = [r.title, r.description, r.subject, r.grade_level, r.resource_type].some(v => v?.toLowerCase().includes(search.toLowerCase()));
    return matchesText && (category === "همه" || r.subject === category);
  }), [resources, search, category]);

  async function authenticate() {
    if (!supabase) return setMessage("اتصال حساب کاربری هنوز تنظیم نشده است.");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setMessage("یک ایمیل معتبر وارد کن.");
    if (password.length < 8) return setMessage("رمز عبور باید حداقل ۸ نویسه داشته باشد.");
    setBusy(true); setMessage("");
    const login = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (!login.error) {
      setBusy(false); setAuthOpen(false); setMessage("");
      return;
    }
    if (login.error.code !== "invalid_credentials") {
      setBusy(false);
      setMessage("ورود انجام نشد. اتصال اینترنت و اطلاعات واردشده را بررسی کن.");
      return;
    }
    const signup = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { display_name: displayName.trim() || cleanEmail.split("@")[0] } }
    });
    setBusy(false);
    if (signup.error) {
      const msg = signup.error.message.toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        setMessage("این ایمیل قبلاً حساب دارد؛ رمز عبور را بررسی کن.");
      } else {
        setMessage("ساخت حساب انجام نشد: " + signup.error.message);
      }
      return;
    }
    if (signup.data.session) {
      setAuthOpen(false); setMessage("");
    } else {
      setMessage("حساب ساخته شد. برای فعال‌سازی، ایمیل تأیید را بررسی کن؛ بعد از تأیید با همین ایمیل و رمز وارد می‌شوی.");
    }
  }

  async function publish() {
    if (!supabase || !file || !title.trim()) return setMessage("عنوان و فایل را وارد کن.");
    if (title.trim().length < 3) return setMessage("عنوان منبع باید حداقل ۳ نویسه داشته باشد.");
    if (title.trim().length > 160) return setMessage("عنوان منبع نباید بیشتر از ۱۶۰ نویسه باشد.");
    if (file.size > 20 * 1024 * 1024) return setMessage("حجم فایل نباید بیشتر از ۲۰ مگابایت باشد.");
    const { data: { user: current }, error: userError } = await supabase.auth.getUser();
    if (userError || !current) return setMessage("ابتدا وارد حساب کاربری شو.");
    setBusy(true); setMessage("");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = current.id + "/" + Date.now() + "-" + safeName;
    const uploaded = await supabase.storage.from("classshare-resources").upload(path, file);
    if (uploaded.error) { setBusy(false); return setMessage("بارگذاری فایل انجام نشد: " + uploaded.error.message); }
    const inserted = await supabase.from("resources").insert({
      title: title.trim(),
      description: description.trim(),
      subject,
      resource_type: resourceType,
      file_path: path,
      file_name: file.name,
      file_size: file.size,
      uploader_id: current.id,
      is_published: true
    });
    if (inserted.error) {
      await supabase.storage.from("classshare-resources").remove([path]);
      setBusy(false);
      return setMessage("فایل بارگذاری شد اما ثبت منبع انجام نشد: " + inserted.error.message);
    }
    setBusy(false);
    setUploadOpen(false); setTitle(""); setDescription(""); setFile(null); setResourceType("جزوه"); setMessage("");
    await loadResources();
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
      <div className="resourceGrid">{filtered.map((r,i)=><article className="resource" key={r.id}><div className="resourceTop"><span className="fileIcon">{["▤","∑","⌘","✧"][i%4]}</span><span className="tag">{r.subject || "عمومی"}</span></div><h3>{r.title}</h3><p>{r.description || "منبعی برای یادگیری و مرور بهتر."}</p><div className="resourceFoot"><span>{r.resource_type || r.grade_level || "منبع آموزشی"}</span><button onClick={()=>download(r.file_path)}>دریافت فایل ↙</button></div></article>)}
      {!filtered.length && <div className="empty"><div>◌</div><h3>هنوز منبعی پیدا نشد</h3><p>با تغییر جست‌وجو یا فیلترها دوباره امتحان کن.</p><button className="secondary" onClick={()=>{setSearch("");setCategory("همه")}}>پاک‌کردن فیلترها</button></div>}</div>
    </section>
    <footer><a className="brand" href="/">Class<span>Share</span></a><span>دانش وقتی به اشتراک گذاشته می‌شه، ارزشمندتره.</span><small>© {new Date().getFullYear()} ClassShare</small></footer>
    {authOpen && <div className="overlay" onClick={()=>setAuthOpen(false)}><div className="modal authModal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setAuthOpen(false)}>×</button><div className="authMark">CS</div><div className="eyebrow">حساب کاربری ClassShare</div><h2>یادگیری رو ادامه بده.</h2><p className="authIntro">با ایمیل و رمز وارد شو؛ اگر اولین باره، حسابت به‌صورت خودکار ساخته می‌شه.</p><label className="fieldLabel">نام نمایشی <span>اختیاری</span><input type="text" placeholder="مثلاً پارسا" value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label className="fieldLabel">ایمیل<input type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="fieldLabel">رمز عبور<div className="passwordWrap"><input type={showPassword?"text":"password"} autoComplete="current-password" placeholder="حداقل ۸ نویسه" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?"پنهان":"نمایش"}</button></div></label><button className="primary full authSubmit" disabled={busy} onClick={authenticate}>{busy?"در حال بررسی...":"ادامه"}</button>{message && <p className="formMessage">{message}</p>}<p className="authFine">با ادامه، شرایط استفاده و حریم خصوصی ClassShare را می‌پذیری.</p></div></div>}
    {uploadOpen && <div className="overlay" onClick={()=>setUploadOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setUploadOpen(false)}>×</button><div className="eyebrow">به اشتراک بگذار</div><h2>انتشار منبع جدید</h2><input placeholder="عنوان منبع" value={title} onChange={e=>setTitle(e.target.value)}/><select value={subject} onChange={e=>setSubject(e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select><select value={resourceType} onChange={e=>setResourceType(e.target.value)}><option value="جزوه">جزوه</option><option value="نمونه‌سؤال">نمونه‌سؤال</option><option value="خلاصه">خلاصه</option><option value="تمرین">تمرین</option><option value="کتاب">کتاب</option><option value="سایر">سایر</option></select><textarea placeholder="توضیح کوتاه (اختیاری)" value={description} onChange={e=>setDescription(e.target.value)}/><label className="filePick">انتخاب فایل (حداکثر ۲۰ مگابایت)<input type="file" onChange={e=>setFile(e.target.files?.[0] || null)}/></label><button className="primary full" disabled={busy} onClick={publish}>{busy?"در حال انتشار...":"انتشار منبع"}</button>{message && <p className="formMessage">{message}</p>}</div></div>}
  </main>;
}