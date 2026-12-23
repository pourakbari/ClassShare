import { NextRequest, NextResponse } from "next/server";
import { appwriteAdmin, requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  try {
    const db = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "classshare-db";
    const result = await appwriteAdmin("/databases/" + encodeURIComponent(db) + "/tables/resources/rows?queries[]=" + encodeURIComponent(JSON.stringify({ method: "orderDesc", attribute: "created_at" })) + "&queries[]=" + encodeURIComponent(JSON.stringify({ method: "limit", values: [100] })));
    return NextResponse.json({ rows: result.rows || [], total: result.total || 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "دریافت منابع ناموفق بود." }, { status: 502 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "شناسه منبع نامعتبر است." }, { status: 400 });
  try {
    const db = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "classshare-db";
    const bucket = "classshare-resources";
    const row = await appwriteAdmin("/databases/" + encodeURIComponent(db) + "/tables/resources/rows/" + encodeURIComponent(id));
    if (row.file_path) {
      try { await appwriteAdmin("/storage/buckets/" + bucket + "/files/" + encodeURIComponent(row.file_path), { method: "DELETE" }); } catch {}
    }
    await appwriteAdmin("/databases/" + encodeURIComponent(db) + "/tables/resources/rows/" + encodeURIComponent(id), { method: "DELETE" });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "حذف منبع ناموفق بود." }, { status: 502 });
  }
}
