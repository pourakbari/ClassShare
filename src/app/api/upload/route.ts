import { NextRequest, NextResponse } from "next/server";
import { Account, Client, ID, Permission, Role, Storage } from "node-appwrite";
import { InputFile } from "node-appwrite/file";

export const runtime = "nodejs";
export const maxDuration = 60;

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1";
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "classshare";
const bucketId = "classshare-resources";

export async function POST(request: NextRequest) {
  try {
    const jwt = request.headers.get("x-appwrite-jwt");
    if (!jwt) return NextResponse.json({ message: "نشست کاربری معتبر نیست؛ دوباره وارد شو." }, { status: 401 });

    const client = new Client().setEndpoint(endpoint).setProject(projectId).setJWT(jwt);
    const account = new Account(client);
    const current = await account.get();

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ message: "فایل دریافت نشد." }, { status: 400 });
    if (file.size < 1 || file.size > 20 * 1024 * 1024) return NextResponse.json({ message: "حجم فایل باید بین ۱ بایت تا ۲۰ مگابایت باشد." }, { status: 400 });

    const allowed = ["pdf", "doc", "docx", "ppt", "pptx", "xlsx", "jpg", "jpeg", "png"];
    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (!allowed.includes(extension)) return NextResponse.json({ message: "نوع فایل پشتیبانی نمی‌شود." }, { status: 400 });

    const storage = new Storage(client);
    const uploaded = await storage.createFile({
      bucketId,
      fileId: ID.unique(),
      file: InputFile.fromBuffer(Buffer.from(await file.arrayBuffer()), file.name, file.type || "application/octet-stream"),
      permissions: [
        Permission.read(Role.any()),
        Permission.update(Role.user(current.$id)),
        Permission.delete(Role.user(current.$id))
      ]
    });

    return NextResponse.json({ $id: uploaded.$id, name: uploaded.name, sizeOriginal: uploaded.sizeOriginal });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "خطای نامشخص در بارگذاری فایل";
    console.error("ClassShare server upload failed:", error);
    return NextResponse.json({ message }, { status: 502 });
  }
}
