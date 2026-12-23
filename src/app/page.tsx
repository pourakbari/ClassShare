"use client";

import { useEffect, useMemo, useState } from "react";
import { account, tablesDB, storage, APPWRITE_CONFIGURED, DATABASE_ID, RESOURCES_TABLE_ID, STORAGE_BUCKET_ID } from "@/lib/appwrite";
import { ID, Permission, Role, Query } from "appwrite";

type Resource = {
  id: string;
  title: string;
  description?: string | null;
  subject?: string | null;
  resource_type?: string | null;
  file_path?: string | null;
  file_name?: string | null;
  file_size?: number | null;
  content?: string | null;
  created_at?: string;
  tags: string[];
};

const suggestedTags = [
  "ریاضی", "فیزیک", "شیمی", "زیست‌شناسی", "برنامه‌نویسی", "هوش مصنوعی",
  "زبان انگلیسی", "ادبیات", "کنکور", "نمونه‌سؤال", "جزوه", "کتاب",
  "مهندسی", "رباتیک", "نجوم", "تاریخ", "اقتصاد", "هنر", "پروژه", "دانشگاه"
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <a className={"brand" + (compact ? " brandCompact" : "")} href="/" aria-label="ClassShare خانه">
      <span className="brandMark" aria-hidden="true">
        <svg viewBox="0 0 48 48" role="img">
          <path d="M7.5 12.5c6.6-2.2 12.2-1.1 16.5 3.1v22c-4.3-4.2-9.9-5.3-16.5-3.1z" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinejoin="round"/>
          <path d="M40.5 12.5c-6.6-2.2-12.2-1.1-16.5 3.1v22c4.3-4.2 9.9-5.3 16.5-3.1z" fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinejoin="round"/>
          <path d="M24 15.7v21.8" stroke="#D7F36B" strokeWidth="2.7" strokeLinecap="round"/>
          <path d="M12.5 19.5c3.4-.7 6.1-.1 8.3 1.6M35.5 19.5c-3.4-.7-6.1-.1-8.3 1.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
          <path d="M24 7.3l2 3.4 3.8.8-2.6 2.8.4 3.8-3.6-1.7-3.6 1.7.4-3.8-2.6-2.8 3.8-.8z" fill="#D7F36B"/>
        </svg>
      </span>
      <span className="brandWord">Class<span>Share</span></span>
    </a>
  );
}

function getResourceTags(raw: any): string[] {
  if (Array.isArray(raw.tags)) return raw.tags.filter((tag: unknown): tag is string => typeof tag === "string" && tag.trim().length > 0);
  if (typeof raw.tags === "string") {
    try {
      const parsed = JSON.parse(raw.tags);
      if (Array.isArray(parsed)) return parsed.filter((tag: unknown): tag is string => typeof tag === "string" && tag.trim().length > 0);
    } catch {}
  }
  return raw.subject ? [String(raw.subject)] : [];
}

function formatSize(bytes?: number | null) {
  if (!bytes) return "فایل آموزشی";
  if (bytes < 1024) return bytes + " بایت";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " کیلوبایت";
  return (bytes / (1024 * 1024)).toFixed(1) + " مگابایت";
}

function fileKind(name?: string | null) {
  const ext = name?.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (["doc", "docx"].includes(ext || "")) return "DOC";
  if (["ppt", "pptx"].includes(ext || "")) return "PPT";
  if (["xls", "xlsx"].includes(ext || "")) return "XLS";
  if (["jpg", "jpeg", "png"].includes(ext || "")) return "IMG";
  return "FILE";
}

export default function Home() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [search, setSearch] = useState("");
  const [activeTag, setActiveTag] = useState("همه");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [resourceType, setResourceType] = useState("جزوه");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [readingResource, setReadingResource] = useState<Resource | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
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
      const mapped = result.rows.map((row: any) => ({
        ...row,
        id: row.$id || row.id,
        tags: getResourceTags(row)
      })) as Resource[];
      setResources(mapped);
    } catch (error) {
      console.error("Appwrite resource load failed", error);
      setMessage("دریافت منابع انجام نشد. کمی بعد دوباره تلاش کن.");
    }
  }

  useEffect(() => {
    void loadResources();
    if (!APPWRITE_CONFIGURED) return;
    account.get().then(current => setUser(current.email ?? null)).catch(() => setUser(null));
  }, []);

  const availableTags = useMemo(() => {
    return Array.from(new Set(resources.flatMap(resource => resource.tags))).sort((a, b) => a.localeCompare(b, "fa"));
  }, [resources]);

  const filtered = useMemo(() => resources.filter(resource => {
    const text = [resource.title, resource.description, resource.subject, resource.file_name, resource.resource_type, ...resource.tags]
      .filter(Boolean).join(" ").toLowerCase();
    const matchesText = text.includes(search.trim().toLowerCase());
    const matchesTag = activeTag === "همه" || resource.tags.includes(activeTag);
    return matchesText && matchesTag;
  }), [resources, search, activeTag]);

  function addTag(value: string) {
    const clean = value.trim().replace(/^#/, "").replace(/\s+/g, " ");
    if (!clean) return;
    if (clean.length > 64) {
      setMessage("هر برچسب می‌تواند حداکثر ۶۴ نویسه داشته باشد.");
      return;
    }
    setSelectedTags(current => current.some(tag => tag.toLocaleLowerCase() === clean.toLocaleLowerCase()) ? current : [...current, clean]);
    setTagInput("");
    setMessage("");
  }

  function toggleSuggestedTag(tag: string) {
    setSelectedTags(current => current.includes(tag) ? current.filter(item => item !== tag) : [...current, tag]);
    setMessage("");
  }

  async function authenticate() {
    if (!APPWRITE_CONFIGURED) return setMessage("اتصال Appwrite هنوز در تنظیمات سایت کامل نشده است.");
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setMessage("یک ایمیل معتبر وارد کن.");
    if (password.length < 8) return setMessage("رمز عبور باید حداقل ۸ نویسه داشته باشد.");
    setBusy(true); setMessage("");
    try {
      try {
        await account.createEmailPasswordSession({ email: cleanEmail, password });
      } catch (loginError: any) {
        // Only try automatic registration for invalid credentials. Do not mask
        // network, rate-limit, origin, or Appwrite service failures as signup.
        if (loginError?.code !== 401) throw loginError;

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
    if (!APPWRITE_CONFIGURED || !title.trim()) return setMessage("عنوان منبع را وارد کن.");
    if (!file && !content.trim()) return setMessage("متن جزوه را بنویس یا یک فایل انتخاب کن.");
    if (content.trim().length > 50000) return setMessage("متن جزوه نباید بیشتر از ۵۰ هزار نویسه باشد.");
    if (!user) return setMessage("برای انتشار، ابتدا وارد حساب کاربری شو.");
    if (title.trim().length < 3) return setMessage("عنوان منبع باید حداقل ۳ نویسه داشته باشد.");
    if (title.trim().length > 160) return setMessage("عنوان منبع نباید بیشتر از ۱۶۰ نویسه باشد.");
    if (description.trim().length > 2000) return setMessage("توضیح منبع نباید بیشتر از ۲۰۰۰ نویسه باشد.");
    if (file && (file.size < 1 || file.size > 20 * 1024 * 1024)) return setMessage("حجم فایل باید بین ۱ بایت تا ۲۰ مگابایت باشد.");

    setBusy(true);
    setMessage("در حال اتصال به حساب کاربری...");
    let uploadedFileId: string | null = null;
    const withTimeout = <T,>(task: Promise<T>, stage: string) => Promise.race([
      task,
      new Promise<never>((_, reject) => window.setTimeout(
        () => reject(new Error(stage + " بیش از ۱۲۰ ثانیه طول کشید. اتصال شبکه یا سرویس را بررسی کن.")),
        120000
      ))
    ]);

    try {
      const current = await withTimeout(account.get(), "دریافت اطلاعات حساب");
      let uploaded: any = null;
      if (file) {
        setMessage("در حال بارگذاری مستقیم فایل در فضای ذخیره‌سازی...");
        uploaded = await withTimeout(storage.createFile({
          bucketId: STORAGE_BUCKET_ID,
          fileId: ID.unique(),
          file,
          permissions: [
            Permission.read(Role.any()),
            Permission.update(Role.user(current.$id)),
            Permission.delete(Role.user(current.$id))
          ]
        }), "بارگذاری فایل در Appwrite");
        uploadedFileId = uploaded.$id;
      }
      setMessage("در حال ثبت منبع در کتابخانه...");
      await withTimeout(tablesDB.createRow({
        databaseId: DATABASE_ID,
        tableId: RESOURCES_TABLE_ID,
        rowId: ID.unique(),
        data: {
          title: title.trim(),
          description: description.trim(),
          subject: selectedTags[0] || "عمومی",
          tags: selectedTags,
          resource_type: file ? resourceType : "نوشته",
          content: content.trim(),
          file_path: uploaded?.$id || "",
          file_name: file?.name || "",
          file_size: file?.size || 0,
          uploader_id: current.$id,
          is_published: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        permissions: [Permission.read(Role.any()), Permission.update(Role.user(current.$id)), Permission.delete(Role.user(current.$id))]
      }), "ثبت اطلاعات منبع");

      setUploadOpen(false);
      setTitle(""); setDescription(""); setContent(""); setFile(null); setSelectedTags([]); setTagInput(""); setResourceType("جزوه"); setMessage("");
      setActiveTag("همه");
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
      const anchor = document.createElement("a");
      anchor.href = url.toString();
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.click();
    } catch (error) {
      console.error("Appwrite download failed", error);
      setMessage("دریافت فایل انجام نشد.");
    }
  }

  async function logout() {
    try { await account.deleteSession({ sessionId: "current" }); } catch {}
    setUser(null);
  }

  return (
    <main>
      <header className="siteHeader">
        <div className="headerInner">
          <div className="headerBrandGroup">
            <Brand />
            <span className="creatorCredit">ساخته‌شده توسط <a href="https://parsapourakbari.ir" target="_blank" rel="noopener noreferrer">پارسا پوراکبری <span aria-hidden="true">↗</span></a></span>
          </div>
          <nav className="mainNav">
            <a href="#library">کتابخانه</a>
            <a href="#how">چطور کار می‌کند؟</a>
          </nav>
          <div className="headerActions">
            {user ? (
              <>
                <span className="userPill" title={user}><span className="userDot" />{user}</span>
                <button className="textButton" onClick={logout}>خروج</button>
              </>
            ) : <button className="textButton" onClick={() => setAuthOpen(true)}>ورود</button>}
            <button className="primaryButton headerUpload" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>
              <span className="plusIcon">＋</span> انتشار منبع
            </button>
          </div>
        </div>
      </header>

      <section className="heroSection">
        <div className="heroGlow" />
        <div className="heroInner">
          <div className="heroCopy">
            <div className="heroEyebrow"><span className="eyebrowLine" />یادگیری، باهم بهتره</div>
            <h1>دانشت را<br /><span>به اشتراک بگذار.</span></h1>
            <p className="heroLead">یک کتابخانه‌ی جمعی برای جزوه‌ها، ایده‌ها و منابعی که یادگیری را ساده‌تر می‌کنند. پیدا کن، یاد بگیر و چیزی به دانش دیگران اضافه کن.</p>
            <div className="heroButtons">
              <button className="primaryButton heroPrimary" onClick={() => document.getElementById("library")?.scrollIntoView({ behavior: "smooth" })}>گشت‌وگذار در کتابخانه <span>←</span></button>
              <button className="secondaryButton" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ بارگذاری منبع</button>
            </div>
            <div className="heroTrust"><span className="trustAvatars"><i>ع</i><i>م</i><i>ن</i></span><span>دانش وقتی به اشتراک گذاشته می‌شود، رشد می‌کند.</span></div>
          </div>
          <div className="heroVisual heroVisualClean" aria-label="هویت بصری ClassShare؛ کتابی برای اشتراک دانش">
            <div className="cleanVisualGlow" />
            <div className="cleanVisualFrame">
              <div className="cleanVisualTop"><span className="cleanVisualDot" /> کتابخانه‌ی دانش جمعی <span className="cleanVisualIndex">CS / 01</span></div>
              <div className="cleanBookStage">
                <div className="cleanBookShadow" />
                <svg className="cleanBookSvg" viewBox="0 0 360 270" role="img" aria-label="کتاب باز">
                  <defs>
                    <linearGradient id="leftPage" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff"/><stop offset="1" stopColor="#e9f1e5"/></linearGradient>
                    <linearGradient id="rightPage" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f9fcf7"/><stop offset="1" stopColor="#dcebd7"/></linearGradient>
                    <linearGradient id="bookCover" x1="0" x2="1"><stop stopColor="#0d503a"/><stop offset="1" stopColor="#2b805a"/></linearGradient>
                  </defs>
                  <path d="M37 67 Q106 43 174 85 L174 226 Q104 186 37 211Z" fill="url(#bookCover)" opacity=".16" transform="translate(0 10)"/>
                  <path d="M180 85 Q252 43 323 67 L323 211 Q251 186 180 226Z" fill="url(#bookCover)" opacity=".16" transform="translate(0 10)"/>
                  <path d="M35 55 Q107 30 178 76 L178 215 Q106 176 35 202Z" fill="url(#leftPage)" stroke="#c9ddc7" strokeWidth="2.5"/>
                  <path d="M182 76 Q253 30 325 55 L325 202 Q254 176 182 215Z" fill="url(#rightPage)" stroke="#c9ddc7" strokeWidth="2.5"/>
                  <path d="M180 76 L180 218" stroke="#80aa7c" strokeWidth="7" strokeLinecap="round"/>
                  <path d="M61 91 Q112 78 151 99 M61 120 Q111 108 151 129 M61 149 Q111 138 151 158" fill="none" stroke="#b8d2b3" strokeWidth="7" strokeLinecap="round"/>
                  <path d="M208 99 Q254 78 299 91 M208 129 Q254 108 299 120 M208 158 Q254 138 299 149" fill="none" stroke="#b8d2b3" strokeWidth="7" strokeLinecap="round"/>
                  <path d="M180 39 L186 51 L199 53 L189 62 L192 75 L180 68 L168 75 L171 62 L161 53 L174 51Z" fill="#c6e86b"/>
                </svg>
                <span className="bookSpark sparkA">✳</span><span className="bookSpark sparkB">✦</span>
              </div>
              <div className="cleanVisualBottom">
                <span className="cleanVisualRule" />
                <strong>دانش، بی‌مرز</strong>
                <p>یادگیری، برای همه</p>
                <span className="cleanVisualMotto">DISCOVER <i>·</i> SHARE <i>·</i> GROW</span>
              </div>
            </div>
            <div className="cleanFloatTag tagDiscover"><span>01</span> کشف دانش تازه</div>
            <div className="cleanFloatTag tagShare"><span>02</span> اشتراک تجربه‌ها</div>
          </div>
        </div>
        <div className="heroStats">
          <div><strong>{resources.length.toLocaleString("fa-IR")}</strong><span>منبع منتشرشده</span></div>
          <span className="statsDivider" />
          <div><strong>{availableTags.length.toLocaleString("fa-IR")}</strong><span>برچسب موضوعی</span></div>
          <span className="statsDivider" />
          <div><strong>∞</strong><span>موضوع برای کشف</span></div>
        </div>
      </section>

      <section className="librarySection" id="library">
        <div className="sectionIntro">
          <div><div className="sectionEyebrow">کتابخانه‌ی ClassShare</div><h2>چیزی برای یادگرفتن پیدا کن.</h2><p>میان منابع جست‌وجو کن یا با انتخاب یک برچسب، دقیق‌تر به موضوع دلخواهت برس.</p></div>
          <button className="secondaryButton addResourceInline" onClick={() => user ? setUploadOpen(true) : setAuthOpen(true)}>＋ افزودن منبع</button>
        </div>

        <div className="libraryToolbar">
          <label className="searchBox">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="جست‌وجوی عنوان، توضیح یا برچسب..." />
            {search && <button type="button" onClick={() => setSearch("")} aria-label="پاک کردن جست‌وجو">×</button>}
          </label>
          <span className="resultCount">{filtered.length.toLocaleString("fa-IR")} نتیجه</span>
        </div>

        <div className="tagFilterArea">
          <span className="filterLabel">مرور بر اساس برچسب</span>
          <div className="tagFilters">
            <button className={"filterChip" + (activeTag === "همه" ? " selected" : "")} onClick={() => setActiveTag("همه")}>همه منابع</button>
            {availableTags.map(tag => <button key={tag} className={"filterChip" + (activeTag === tag ? " selected" : "")} onClick={() => setActiveTag(tag)}>#{tag}</button>)}
          </div>
        </div>

        {message && !uploadOpen && !authOpen && <div className="notice">{message}</div>}
        {!APPWRITE_CONFIGURED && <div className="notice">اتصال Appwrite هنوز در تنظیمات محیطی پروژه کامل نشده است.</div>}

        <div className="resourceGrid">
          {filtered.map((resource, index) => (
            <article className="resourceCard" key={resource.id}>
              <div className="cardTopline">
                <span className={"fileBadge file" + (resource.file_path ? fileKind(resource.file_name) : "TEXT")}>{resource.file_path ? fileKind(resource.file_name) : "متن"}</span>
                <span className="cardIndex">{String(index + 1).padStart(2, "0")}</span>
              </div>
              <h3>{resource.title}</h3>
              <p className="cardDescription">{resource.description || (resource.content ? resource.content.slice(0, 170) + (resource.content.length > 170 ? "…" : "") : "این منبع را برای یادگیری و مرور بهتر به اشتراک گذاشته‌اند.")}</p>
              <div className="cardTags">
                {resource.tags.slice(0, 4).map(tag => <button key={tag} onClick={() => setActiveTag(tag)}>#{tag}</button>)}
                {resource.tags.length > 4 && <span>+{resource.tags.length - 4}</span>}
              </div>
              <div className="cardFooter">
                <div className="fileMeta"><span>{resource.resource_type || "منبع آموزشی"}</span>{resource.file_path && <><i /> <span>{formatSize(resource.file_size)}</span></>}</div>
                {resource.file_path ? <button className="downloadButton" onClick={() => download(resource.file_path)} aria-label={"دریافت " + resource.title}><span>دریافت</span><b>↓</b></button> : <button className="downloadButton" onClick={() => setReadingResource(resource)} aria-label={"مطالعه " + resource.title}><span>مطالعه</span><b>↗</b></button>}
              </div>
            </article>
          ))}
          {!filtered.length && (
            <div className="emptyState">
              <div className="emptyIcon">⌕</div>
              <h3>{search || activeTag !== "همه" ? "چیزی با این مشخصات پیدا نشد" : "کتابخانه هنوز خالی است"}</h3>
              <p>{search || activeTag !== "همه" ? "عبارت جست‌وجو یا برچسب دیگری را امتحان کن." : "اولین منبع را منتشر کن تا کتابخانه شکل بگیرد."}</p>
              <button className="secondaryButton" onClick={() => { setSearch(""); setActiveTag("همه"); }}>نمایش همه منابع</button>
            </div>
          )}
        </div>
      </section>

      <section className="howSection howSectionFixed" id="how">
        <div className="howIntro howIntroFixed">
          <div className="sectionEyebrow">از کشف تا رشد</div>
          <h2>یادگیری در <span>سه قدم ساده</span></h2>
          <p>دانش را پیدا کن، با دیگران به اشتراک بگذار و به رشد جمعی کمک کن.</p>
        </div>
        <div className="howSteps howStepsFixed">
          <article className="howStep howStepFixed">
            <div className="stepCardTop"><span className="stepNo">01</span><span className="stepIcon" aria-hidden="true">⌕</span></div>
            <h3>کشف کن</h3><p>منابع را جست‌وجو کن و با برچسب‌ها به موضوعات موردعلاقه‌ات برس.</p>
          </article>
          <article className="howStep howStepFixed">
            <div className="stepCardTop"><span className="stepNo">02</span><span className="stepIcon" aria-hidden="true">↥</span></div>
            <h3>به اشتراک بگذار</h3><p>فایل خودت را بارگذاری کن و برچسب‌های پیشنهادی یا دلخواهت را اضافه کن.</p>
          </article>
          <article className="howStep howStepFixed">
            <div className="stepCardTop"><span className="stepNo">03</span><span className="stepIcon" aria-hidden="true">✳</span></div>
            <h3>رشد بده</h3><p>دانشی که به اشتراک می‌گذاری می‌تواند مسیر یادگیری فرد دیگری را بهتر کند.</p>
          </article>
        </div>
      </section>

      <footer className="siteFooter">
        <div className="footerBrand"><Brand /><p>دانش وقتی به اشتراک گذاشته می‌شود، ارزشمندتر است.</p></div>
        <span className="footerNote">ساخته‌شده برای یادگیری جمعی <b>✳</b></span>
        <small>© {new Date().getFullYear()} ClassShare</small>
      </footer>

      {authOpen && (
        <div className="modalOverlay" onClick={() => !busy && setAuthOpen(false)}>
          <div className="modalCard authCard" onClick={event => event.stopPropagation()}>
            <button className="modalClose" onClick={() => !busy && setAuthOpen(false)}>×</button>
            <Brand />
            <div className="modalEyebrow">حساب کاربری ClassShare</div>
            <h2>به جمع یادگیرنده‌ها بپیوند.</h2>
            <p className="modalIntro">با ایمیل و رمز وارد شو؛ اگر اولین بار است، حسابت به‌صورت خودکار ساخته می‌شود.</p>
            <label className="formField">نام نمایشی <em>اختیاری</em><input type="text" placeholder="مثلاً پارسا" value={displayName} onChange={event => setDisplayName(event.target.value)} /></label>
            <label className="formField">ایمیل<input type="email" autoComplete="email" placeholder="name@example.com" value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label className="formField">رمز عبور<div className="passwordField"><input type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="حداقل ۸ نویسه" value={password} onChange={event => setPassword(event.target.value)} /><button type="button" onClick={() => setShowPassword(value => !value)}>{showPassword ? "پنهان" : "نمایش"}</button></div></label>
            <button className="primaryButton modalSubmit" disabled={busy} onClick={authenticate}>{busy ? "در حال بررسی..." : "ادامه"}</button>
            {message && <p className="formMessage">{message}</p>}
          </div>
        </div>
      )}

      {readingResource && (
        <section className="readerPage" role="dialog" aria-modal="true" aria-label={"مطالعه " + readingResource.title}>
          <header className="readerHeader">
            <a className="readerBrand" href="/" aria-label="بازگشت به ClassShare"><Brand compact /></a>
            <div className="readerHeaderCenter">کتابخانهٔ ClassShare <span> / </span> مطالعهٔ نوشته</div>
            <button className="readerClose" onClick={() => setReadingResource(null)}><span>×</span> بازگشت به کتابخانه</button>
          </header>
          <main className="readerLayout">
            <article className="readerArticle">
              <div className="readerEyebrow"><span /> نوشتهٔ آموزشی</div>
              <h1 className="readerTitle">{readingResource.title}</h1>
              {readingResource.description && <p className="readerLead">{readingResource.description}</p>}
              <div className="readerMeta">
                <span>ClassShare</span>
                {readingResource.created_at && <><i /> <time dateTime={readingResource.created_at}>{new Date(readingResource.created_at).toLocaleDateString("fa-IR", {year:"numeric",month:"long",day:"numeric"})}</time></>}
                <i /><span>{readingResource.content?.length.toLocaleString("fa-IR") || "۰"} نویسه</span>
              </div>
              <div className="readerRule" />
              <div className="readerContent">
                {(readingResource.content || "").split(/\n{2,}/).map((paragraph, index) => (
                  <p key={index}>{paragraph.split("\n").map((line, lineIndex) => <span key={lineIndex}>{line}{lineIndex < paragraph.split("\n").length - 1 && <br />}</span>)}</p>
                ))}
              </div>
              {readingResource.tags.length > 0 && <div className="readerTags">{readingResource.tags.map(tag => <span key={tag}>#{tag}</span>)}</div>}
              <footer className="readerFooter"><span>پایان نوشته</span><span>ClassShare · دانش، بی‌مرز</span></footer>
            </article>
            <aside className="readerAside">
              <div className="readerAsideMark">CS <span>✳</span></div>
              <strong>مطالعه کن، کشف کن، رشد کن.</strong>
              <p>دانش وقتی به اشتراک گذاشته می‌شود، برای همه ارزشمندتر است.</p>
              <button onClick={() => setReadingResource(null)}>بازگشت به کتابخانه <b>←</b></button>
            </aside>
          </main>
        </section>
      )}

      {uploadOpen && (
        <div className="modalOverlay" onClick={() => !busy && setUploadOpen(false)}>
          <div className="modalCard uploadCard" onClick={event => event.stopPropagation()}>
            <button className="modalClose" onClick={() => !busy && setUploadOpen(false)}>×</button>
            <div className="modalEyebrow">دانشت را به اشتراک بگذار</div>
            <h2>منبع تازه‌ای اضافه کن.</h2>
            <p className="modalIntro">موضوع محدود نیست؛ هر برچسب مرتبطی که لازم داری بساز.</p>
            <label className="formField">عنوان منبع<input placeholder="مثلاً خلاصه فصل اول فیزیک" value={title} onChange={event => setTitle(event.target.value)} /></label>
            <label className="formField">نوع منبع<select value={resourceType} onChange={event => setResourceType(event.target.value)}><option value="جزوه">جزوه</option><option value="نمونه‌سؤال">نمونه‌سؤال</option><option value="خلاصه">خلاصه</option><option value="تمرین">تمرین</option><option value="کتاب">کتاب</option><option value="پروژه">پروژه</option><option value="سایر">سایر</option></select></label>
            <div className="formField">
              <span>برچسب‌ها <em>چند انتخابی و بدون محدودیت تعداد</em></span>
              <div className="tagComposer">
                {selectedTags.map(tag => <span className="selectedTag" key={tag}>#{tag}<button type="button" onClick={() => setSelectedTags(current => current.filter(item => item !== tag))} aria-label={"حذف " + tag}>×</button></span>)}
                <input value={tagInput} onChange={event => setTagInput(event.target.value)} onKeyDown={event => {
                  if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addTag(tagInput); }
                }} placeholder="برچسب دلخواه را بنویس و Enter بزن..." />
                {tagInput.trim() && <button className="addTagButton" type="button" onClick={() => addTag(tagInput)}>افزودن</button>}
              </div>
              <div className="suggestionHeader"><span>پیشنهادها</span><small>انتخاب کن یا برچسب خودت را بساز</small></div>
              <div className="suggestionTags">
                {suggestedTags.map(tag => <button type="button" key={tag} className={selectedTags.includes(tag) ? "suggestionTag picked" : "suggestionTag"} onClick={() => toggleSuggestedTag(tag)}>{selectedTags.includes(tag) ? "✓ " : "+ "}{tag}</button>)}
              </div>
            </div>
            <label className="formField">متن جزوه یا نوشته <em>اختیاری، تا ۵۰ هزار نویسه</em><textarea className="noteEditor" placeholder="متن آموزشی‌ات را اینجا بنویس...\n\nمی‌توانی توضیح، نکته‌ها، مثال‌ها و تمرین‌ها را وارد کنی." value={content} onChange={event => setContent(event.target.value)} rows={10} maxLength={50000} /></label>
            <div className="editorCount">{content.length.toLocaleString("fa-IR")} / ۵۰٬۰۰۰ نویسه</div>
            <label className="uploadDrop">
              <span className="uploadIcon">↥</span>
              <strong>{file ? file.name : "فایل خود را انتخاب کن"}</strong>
              <small>{file ? formatSize(file.size) : "اختیاری · PDF، Word، PowerPoint، Excel یا تصویر · حداکثر ۲۰ مگابایت"}</small>
              <input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx,.jpg,.jpeg,.png" onChange={event => setFile(event.target.files?.[0] || null)} />
              {file && <button type="button" className="removeSelectedFile" onClick={event => { event.preventDefault(); setFile(null); }}>حذف فایل انتخاب‌شده ×</button>}
            </label>
            <button className="primaryButton modalSubmit" disabled={busy} onClick={publish}>{busy ? "در حال انتشار..." : "انتشار منبع"}</button>
            {message && <p className="formMessage">{message}</p>}
          </div>
        </div>
      )}
    </main>
  );
}
