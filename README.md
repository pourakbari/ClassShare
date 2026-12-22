# ClassShare

پلتفرم فارسی اشتراک منابع آموزشی؛ جزوه، نمونه‌سؤال و محتوای کمک‌آموزشی.

## اجرا
1. وابستگی‌ها را نصب کنید: `npm install`
2. فایل `.env.local` را از روی `.env.example` بسازید و مقادیر Supabase را وارد کنید.
3. اجرا: `npm run dev`

## Supabase
این پروژه به جدول `resources` با ستون‌های `id, title, description, subject, grade, file_path, uploader_id, is_published, created_at` و Storage bucket با نام `classshare-resources` نیاز دارد. احراز هویت از Supabase Auth انجام می‌شود.

## استقرار
پروژه برای استقرار خودکار روی Vercel با شاخه `main` آماده است.
