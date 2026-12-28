import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

const SECRET = process.env.AUTH_SECRET || "credito-demo-secret-cambiar-en-prod-2026";
const COOKIE = "credito_session";

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pw, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
export function verifyPassword(pw: string, stored: string) {
  try {
    const [salt, hash] = stored.split(":");
    const h = scryptSync(pw, salt, 64).toString("hex");
    return timingSafeEqual(Buffer.from(h), Buffer.from(hash));
  } catch { return false; }
}
function sign(payload: string) {
  return createHmac("sha256", SECRET).update(payload).digest("hex");
}
export function createToken(userId: number) {
  const payload = `${userId}.${Date.now()}`;
  return `${payload}.${sign(payload)}`;
}
export function parseToken(token: string): number | null {
  try {
    const [id, ts, sig] = token.split(".");
    if (!id || !ts || !sig) return null;
    const expected = sign(`${id}.${ts}`);
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    if (Date.now() - Number(ts) > 1000 * 60 * 60 * 24 * 7) return null;
    return Number(id);
  } catch { return null; }
}
export async function setSession(userId: number) {
  const c = await cookies();
  const h = await headers();
  const proto = (h.get("x-forwarded-proto") || "").toLowerCase();
  const host = (h.get("x-forwarded-host") || h.get("host") || "").toLowerCase();
  const isLocalHost =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("192.168.") ||
    host.startsWith("10.") ||
    host.startsWith("172.") ||
    host.startsWith("[::1]");
  const useCrossSiteSecure =
    process.env.COOKIE_SECURE === "true" ||
    proto.includes("https") ||
    (process.env.NODE_ENV === "production" && !isLocalHost);

  c.set(COOKIE, createToken(userId), {
    httpOnly: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    sameSite: useCrossSiteSecure ? "none" : "lax",
    secure: useCrossSiteSecure,
  });
}
export async function clearSession() {
  const c = await cookies();
  c.delete(COOKIE);
}
export type SessionUser = { id: number; email: string; fullName: string; role: string; dni: string | null };
export async function getSessionUser(): Promise<SessionUser | null> {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (!token) return null;
  const id = parseToken(token);
  if (!id) return null;
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!rows[0]) return null;
  const u = rows[0];
  return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, dni: u.dni };
}
