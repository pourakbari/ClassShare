import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "classshare_admin";
const DAY = 60 * 60 * 24;

function secret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

export function isAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_SESSION_SECRET && process.env.APPWRITE_API_KEY);
}

export function createAdminToken() {
  const expires = Math.floor(Date.now() / 1000) + DAY;
  const signature = createHmac("sha256", secret()).update(String(expires)).digest("hex");
  return expires + "." + signature;
}

export function verifyAdminToken(token: string | undefined) {
  if (!token || !secret()) return false;
  const [expiresText, signature] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isSafeInteger(expires) || expires < Math.floor(Date.now() / 1000) || !signature) return false;
  const expected = createHmac("sha256", secret()).update(expiresText).digest();
  let actual: Buffer;
  try { actual = Buffer.from(signature, "hex"); } catch { return false; }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function requireAdmin() {
  const token = cookies().get(COOKIE)?.value;
  return verifyAdminToken(token);
}

export function adminCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: DAY };
}

export async function appwriteAdmin(path: string, init: RequestInit = {}) {
  const endpoint = (process.env.APPWRITE_ENDPOINT || process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1").replace(/\/$/, "");
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "classshare";
  const key = process.env.APPWRITE_API_KEY;
  if (!key) throw new Error("APPWRITE_API_KEY is not configured");
  const response = await fetch(endpoint + path, {
    ...init,
    cache: "no-store",
    headers: {
      "X-Appwrite-Project": project,
      "X-Appwrite-Key": key,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
  const contentType = response.headers.get("content-type") || "";
  const body = await response.text();
  let data: any = {};
  if (contentType.includes("application/json")) {
    try { data = body ? JSON.parse(body) : {}; } catch { data = {}; }
  }
  if (!response.ok) {
    const message = typeof data.message === "string" ? data.message : "پاسخ نامعتبر از Appwrite (HTTP " + response.status + "). تنظیمات endpoint و شناسه پروژه را بررسی کن.";
    throw new Error(message);
  }
  if (!contentType.includes("application/json")) {
    throw new Error("Appwrite به‌جای JSON پاسخ HTML فرستاد؛ آدرس API یا شناسه پروژه را بررسی کن.");
  }
  return data;
}

export { COOKIE };
