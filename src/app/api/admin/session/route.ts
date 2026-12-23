import { NextRequest, NextResponse } from "next/server";
import { adminCookieOptions, createAdminToken, isAdminConfigured, COOKIE } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ configured: isAdminConfigured() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isAdminConfigured()) return NextResponse.json({ error: "پنل مدیریت هنوز در تنظیمات سرور فعال نشده است." }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const password = (await request.json().catch(() => ({})))?.password;
  if (typeof password !== "string" || password.length > 512 || password !== process.env.ADMIN_PASSWORD) {
    return NextResponse.json({ error: "رمز مدیریت صحیح نیست." }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, createAdminToken(), adminCookieOptions());
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, "", { ...adminCookieOptions(), maxAge: 0 });
  return response;
}
