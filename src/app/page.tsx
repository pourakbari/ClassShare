"use client";

import { useEffect, useMemo, useState } from "react";
import { account, tablesDB, storage, APPWRITE_CONFIGURED, DATABASE_ID, RESOURCES_TABLE_ID, STORAGE_BUCKET_ID } from "@/lib/appwrite";
import { ID, Permission, Role, Query } from "appwrite";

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
    if (!APPWRITE_CONFIGURED) return;
    try {
      const result = await tablesDB.listRows({
        databaseId: DATABASE_ID,
        tableId: RESOURCES_TABLE_ID,
        queries: [Query.equal("is_published", true), Query.orderDesc("created_at"), Query.limit(100)]
      });
      setResources(result.rows as unknown as Resource[]);
    } catch (error) {
      console.error("Appwrite resource load failed", error);
      setMessage("دریافت منابع انجام نشد. کمی بعد دوباره تلاش کن.");
    }
  }

  useEffect(() => {
    void loadResources();
    if (!APPWRITE_CONFIGURED) return;
    account.get()
      .then(current => setUser(current.email ?? null))
      .catch(() => setUser(null));
  }, []);

  const filtered = useMemo(() => resources.filter(r => {
    const matchesText = [r.title, r.description, r.subject, r.grade_level, r.resource_type].some(v => v?.toLowerCase().includes(search.toLowerCase()));
    return matchesText && (category === "همه" || r.subject === category);
  }), [resources, search, category]);

  async function authenticate() {
    if (!APPWRITE_CONFIGURED) return setMessage("اتصال Appwrite هنوز در تنظیمات سایت کامل نشده است.");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setMessage("یک ایمیل معتبر وارد کن.");
    if (password.length < 8) return setMessage("رمز عبور باید حداقل ۸ نویسه داشته باشد.");
    setBusy(true); setMessage("");
    try {
      try {
        await account.createEmailPasswordSession({ email: cleanEmail, password });
      } catch (loginError) {
        try {
          await account.create({ userId: ID.unique(), email: cleanEmail, password, name: displayName.trim() || cleanEmail.split("@")[0] });
        } catch (createError: any) {
          if (createError?.code === 409) throw new Error("این ایمیل قبلاً حساب دارد؛ رمز عبور را بررسی کن.");
          throw createError;
        }
        await account.createEmailPasswordSession({ email: cleanEmail, password });
        const current = await account.get();
        try {
          await tablesDB.createRow({
            databaseId: DATABASE_ID,
            tableId: "profiles",
            rowId: current.$id,
            data: {
              username: cleanEmail.split("@")[0].slice(0, 30),
              full_name: displayName.trim() || current.name || cleanEmail.split("@")[0],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            },
            permissions: [Permission.read(Role.any()), Permission.update(Role.user(current.$id))]
          });
        } catch (profileError) {
          console.warn("Profile row was not created", profileError);
        }
      }
      const current = await account.get();
      setUser(current.email ?? cleanEmail);
      setBusy(false); setAuthOpen(false); setMessage("");
    } catch (error: any) {
      setBusy(false);
      setMessage(error?.message || "ورود یا ساخت حساب انجام نشد. دوباره تلاش کن.");
    }
  }

  async function publish() {
    if (!APPWRITE_CONFIGURED || !file || !title.trim()) return setMessage("عنوان و فایل را وارد کن.");
    if (title.trim().length < 3) return setMessage("عنوان منبع باید حداقل ۳ نویسه داشته باشد.");
    if (title.trim().length > 160) return setMessage("عنوان منبع نباید بیشتر از ۱۶۰ نویسه باشد.");
    if (file.size > 20 * 1024 * 1024) return setMessage("حجم فایل نباید بیشتر از ۲۰ مگابایت باشد.");
    setBusy(true); setMessage("در حال اتصال به حساب کاربری...");
    let uploadedFileId: string | null = null;
    const withTimeout = <T,>(task: Promise<T>, stage: string) => Promise.race([
      task,
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error(stage + " بیش از ۹۰ ثانیه طول کشید. اتصال شبکه یا سرویس را بررسی کن و دوباره تلاش کن.")), 90000))
    ]);
    try {
      const current = await withTimeout(account.get(), "دریافت اطلاعات حساب");
      setMessage("در حال ارسال فایل به فضای ذخیره‌سازی...");
      const jwt = await withTimeout(account.createJWT(), "ایجاد دسترسی امن بارگذاری");
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      const uploadResponse = await withTimeout(fetch("/api/upload", {
        method: "POST",
        headers: { "x-appwrite-jwt": jwt.jwt },
        body: uploadForm
      }), "ارسال فایل به سرور ClassShare");
      const uploadResult = await uploadResponse.json();
      if (!uploadResponse.ok) throw new Error(uploadResult?.message || "بارگذاری فایل انجام نشد.");
      const uploaded = uploadResult as { $id: string };
      uploadedFileId = uploaded.$id;
      setMessage("فایل ارسال شد؛ در حال ثبت مشخصات منبع...");
      await withTimeout(tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: RESOURCES_TABLE_ID,
        rowId: ID.unique(),
        data: {
          title: title.trim(),
          description: description.trim(),
          subject,
          resource_type: resourceType,
          file_path: uploaded.$id,
          file_name: file.name,
          file_size: file.size,
          uploader_id: current.$id,
          is_published: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        permissions: [Permission.read(Role.any()), Permission.update(Role.user(current.$id)), Permission.delete(Role.user(current.$id))]
      }), "ثبت اطلاعات منبع");
      setUploadOpen(false); setTitle(""); setDescription(""); setFile(null); setResourceType("جزوه"); setMessage("");
      await loadResources();
    } catch (error: any) {
      if (uploadedFileId) {
        try { await storage.deleteFile({ bucketId: STORAGE_BUCKET_ID, fileId: uploadedFileId }); } catch {}
      }
      setMessage("انتشار منبع انجام نشد: " + (error?.message || "خطای نامشخص"));
    } finally {
      setBusy(false);
    }
  }

  async function download(path?: string | null) {
    if (!APPWRITE_CONFIGURED || !path) return;
    try {
      const url = storage.getFileDownload({ bucketId: STORAGE_BUCKET_ID, fileId: path });
      const a = document.createElement("a");
      a.href = url.toString();
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.download = "resource";
      a.click();
    } catch (error) {
      console.error("Appwrite download failed", error);
      setMessage("دریافت فایل انجام نشد.");
    }
  }

  async function logout() {
    try { await account.deleteSession({ sessionId: "current" }); } catch {}
    setUser(null);
  }

  return <main>
    <nav className="nav"><a className="brand" href="/">Class<span>Share</span></a><div className="navActions">
      {user ? <><span className="userEmail">{user}</span><button className="ghost" onClick={logout}>خروج</button></> : <button className="ghost" onClick={() => setAuthOpen(true)}>ورود / ثبت‌نام</button>}
      <button className="primary small" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ انتشار منبع</button>
    </div></nav>
    <section className="hero"><div className="heroText"><div className="eyebrow">یادگیری، باهم بهتره</div>
      <h1>دانشت رو به اشتراک بذار.<br/><em>از دیگران یاد بگیر.</em></h1>
      <p>جزوه‌ها، نمونه‌سؤال‌ها و منابع آموزشی مفید رو پیدا کن یا چیزهایی که بلدی با بقیه به اشتراک بذار.</p>
      <div className="heroActions"><button className="primary" onClick={() => document.getElementById("library")?.scrollIntoView({behavior:"smooth"})}>مشاهده منابع <span>←</span></button><button className="secondary" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ انتشار منبع</button></div>
    </div><div className="heroArt"><div className="artCircle"></div><div className="floating note">✎ <b>جزوه‌های کاربردی</b><small>یادگیری جمعی</small></div><div className="floating stat"><strong>{resources.length.toLocaleString("fa-IR")}</strong><small>منبع آموزشی</small></div><div className="book">C<span>S</span></div></div></section>
    <section className="library" id="library"><div className="sectionHead"><div><div className="eyebrow">کتابخانه جمعی</div><h2>منابع آموزشی</h2><p>چیزی که دنبالش هستی رو پیدا کن.</p></div><span className="count">{filtered.length.toLocaleString("fa-IR")} منبع</span></div>
      <div className="filters"><div className="search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="جست‌وجوی جزوه، درس یا موضوع..." /></div><div className="chips">{categories.map(c=><button key={c} className={category===c?"chip active":"chip"} onClick={()=>setCategory(c)}>{c}</button>)}</div></div>
      {!APPWRITE_CONFIGURED && <div className="notice">اتصال Appwrite هنوز در تنظیمات محیطی پروژه کامل نشده است.</div>}
      {message && <div className="notice">{message}</div>}
      <div className="resourceGrid">{filtered.map((r,i)=><article className="resource" key={r.id}><div className="resourceTop"><span className="fileIcon">{["▤","∑","⌘","✧"][i%4]}</span><span className="tag">{r.subject || "عمومی"}</span></div><h3>{r.title}</h3><p>{r.description || "منبعی برای یادگیری و مرور بهتر."}</p><div className="resourceFoot"><span>{r.resource_type || r.grade_level || "منبع آموزشی"}</span><button onClick={()=>download(r.file_path)}>دریافت فایل ↙</button></div></article>)}
      {!filtered.length && <div className="empty"><div>◌</div><h3>هنوز منبعی پیدا نشد</h3><p>با تغییر جست‌وجو یا فیلترها دوباره امتحان کن.</p><button className="secondary" onClick={()=>{setSearch("");setCategory("همه")}}>پاک‌کردن فیلترها</button></div>}</div>
    </section>
    <footer><a className="brand" href="/">Class<span>Share</span></a><span>دانش وقتی به اشتراک گذاشته می‌شه، ارزشمندتره.</span><small>© {new Date().getFullYear()} ClassShare</small></footer>
    {authOpen && <div className="overlay" onClick={()=>setAuthOpen(false)}><div className="modal authModal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setAuthOpen(false)}>×</button><div className="authMark">CS</div><div className="eyebrow">حساب کاربری ClassShare</div><h2>یادگیری رو ادامه بده.</h2><p className="authIntro">با ایمیل و رمز وارد شو؛ اگر اولین باره، حسابت به‌صورت خودکار ساخته می‌شه.</p><label className="fieldLabel">نام نمایشی <span>اختیاری</span><input type="text" placeholder="مثلاً پارسا" value={displayName} onChange={e=>setDisplayName(e.target.value)}/></label><label className="fieldLabel">ایمیل<input type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="fieldLabel">رمز عبور<div className="passwordWrap"><input type={showPassword?"text":"password"} autoComplete="current-password" placeholder="حداقل ۸ نویسه" value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShowPassword(v=>!v)}>{showPassword?"پنهان":"نمایش"}</button></div></label><button className="primary full authSubmit" disabled={busy} onClick={authenticate}>{busy?"در حال بررسی...":"ادامه"}</button>{message && <p className="formMessage">{message}</p>}<p className="authFine">با ادامه، شرایط استفاده و حریم خصوصی ClassShare را می‌پذیری.</p></div></div>}
    {uploadOpen && <div className="overlay" onClick={()=>setUploadOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setUploadOpen(false)}>×</button><div className="eyebrow">به اشتراک بگذار</div><h2>انتشار منبع جدید</h2><input placeholder="عنوان منبع" value={title} onChange={e=>setTitle(e.target.value)}/><select value={subject} onChange={e=>setSubject(e.target.value)}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select><select value={resourceType} onChange={e=>setResourceType(e.target.value)}><option value="جزوه">جزوه</option><option value="نمونه‌سؤال">نمونه‌سؤال</option><option value="خلاصه">خلاصه</option><option value="تمرین">تمرین</option><option value="کتاب">کتاب</option><option value="سایر">سایر</option></select><textarea placeholder="توضیح کوتاه (اختیاری)" value={description} onChange={e=>setDescription(e.target.value)}/><label className="filePick">انتخاب فایل (حداکثر ۲۰ مگابایت)<input type="file" onChange={e=>setFile(e.target.files?.[0] || null)}/></label><button className="primary full" disabled={busy} onClick={publish}>{busy?"در حال انتشار...":"انتشار منبع"}</button>{message && <p className="formMessage">{message}</p>}</div></div>}
  </main>;
}