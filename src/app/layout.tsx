import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClassShare | کتابخانه‌ی دانش جمعی",
  description: "منابع آموزشی را کشف کن، دانش خودت را به اشتراک بگذار و با برچسب‌های دلخواهت یادگیری را پیدا کن.",
  applicationName: "ClassShare",
  themeColor: "#145b43",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg"
  },
  openGraph: {
    title: "ClassShare | دانش را به اشتراک بگذار",
    description: "یک کتابخانه‌ی جمعی برای کشف و اشتراک منابع آموزشی.",
    siteName: "ClassShare",
    locale: "fa_IR",
    type: "website"
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}