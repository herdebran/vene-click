import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { verifyPassword, setSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export async function POST(req: Request) {
  await ensureSeed();
  const { email, password } = await req.json();
  if (!email || !password) return NextResponse.json({ error: "Email y contraseña requeridos" }, { status: 400 });
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
  const u = rows[0];
  if (!u || !verifyPassword(password, u.passwordHash)) return NextResponse.json({ error: "Credenciales inválidas" }, { status: 401 });
  await setSession(u.id);
  return NextResponse.json({ user: { id: u.id, email: u.email, fullName: u.fullName, role: u.role, dni: u.dni } });
}
