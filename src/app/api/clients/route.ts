import { NextResponse } from "next/server";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (me.role === "cliente") {
    const rows = await db.select().from(clients).where(eq(clients.email, me.email));
    return NextResponse.json({ clients: rows });
  }
  const rows = await db.select().from(clients).orderBy(clients.id);
  return NextResponse.json({ clients: rows });
}
export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const b = await req.json();
  if (!b.dni || !b.firstName || !b.lastName || !b.email || !b.phone)
    return NextResponse.json({ error: "DNI, nombre, apellido, email y celular son requeridos" }, { status: 400 });
  const [inserted] = await db.insert(clients).values({
    dni: b.dni, firstName: b.firstName, lastName: b.lastName,
    email: b.email, phone: b.phone, address: b.address || null, rif: b.rif || null,
  }).$returningId();
  const [row] = await db.select().from(clients).where(eq(clients.id, inserted.id)).limit(1);
  return NextResponse.json({ client: row });
}
export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const b = await req.json();
  await db.update(clients).set({
    dni: b.dni, firstName: b.firstName, lastName: b.lastName,
    email: b.email, phone: b.phone, address: b.address || null, rif: b.rif || null,
  }).where(eq(clients.id, b.id));
  const [row] = await db.select().from(clients).where(eq(clients.id, b.id)).limit(1);
  return NextResponse.json({ client: row });
}
export async function DELETE(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const { id } = await req.json();
  await db.delete(clients).where(eq(clients.id, id));
  return NextResponse.json({ ok: true });
}
