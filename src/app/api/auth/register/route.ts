import { NextResponse } from "next/server";
import { db } from "@/db";
import { users, clients } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { hashPassword, setSession } from "@/lib/auth";

export async function POST(req: Request) {
  const body = await req.json();
  const { email, password, fullName, role, dni, phone, address, rif } = body;
  if (!email || !password || !fullName) return NextResponse.json({ error: "Completá todos los campos obligatorios" }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: "La contraseña debe tener al menos 6 caracteres" }, { status: 400 });
  const exists = await db.select({ id: users.id }).from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
  if (exists.length) return NextResponse.json({ error: "Ya existe un usuario con ese email" }, { status: 409 });
  const r = role === "asesor" ? "asesor" : "cliente";
  const [insertedUser] = await db.insert(users).values({
    email: email.toLowerCase().trim(), passwordHash: hashPassword(password),
    fullName, role: r, dni: dni || null,
  }).$returningId();
  const [u] = await db.select().from(users).where(eq(users.id, insertedUser.id)).limit(1);
  // Si es cliente, crear ficha de cliente vinculada
  if (r === "cliente" && dni) {
    const parts = fullName.trim().split(/\s+/);
    const lastName = parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
    const firstName = parts.length > 1 ? parts[0] : parts[0];
    await db.insert(clients).values({
      dni, firstName, lastName, email: email.toLowerCase().trim(),
      phone: phone || "—", address: address || null, rif: rif || null, userId: u.id,
    }).onDuplicateKeyUpdate({ set: { dni: sql`dni` } });
  }
  await setSession(u.id);
  return NextResponse.json({ user: { id: u.id, email: u.email, fullName: u.fullName, role: u.role, dni: u.dni } });
}
