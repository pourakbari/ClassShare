import { NextRequest, NextResponse } from "next/server";
import { appwriteAdmin, requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  try {
    const result = await appwriteAdmin("/users?queries[]=" + encodeURIComponent(JSON.stringify({ method: "limit", values: [100] })));
    return NextResponse.json({ users: result.users || [], total: result.total || 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "دریافت کاربران ناموفق بود." }, { status: 502 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });
  const { id } = await request.json().catch(() => ({}));
  if (typeof id !== "string" || !id) return NextResponse.json({ error: "شناسه کاربر نامعتبر است." }, { status: 400 });
  try {
    await appwriteAdmin("/users/" + encodeURIComponent(id), { method: "DELETE" });
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "حذف کاربر ناموفق بود." }, { status: 502 });
  }
}
