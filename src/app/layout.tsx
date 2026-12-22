import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClassShare | اشتراک دانش",
  description: "دانشت رو به اشتراک بذار. از دیگران یاد بگیر.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}