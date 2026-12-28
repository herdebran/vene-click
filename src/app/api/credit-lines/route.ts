import { NextResponse } from "next/server";
import { db } from "@/db";
import { creditLines } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export async function GET() {
  await ensureSeed();
  const rows = await db.select().from(creditLines).orderBy(creditLines.id);
  return NextResponse.json({ lines: rows });
}
export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const b = await req.json();
  if (!b.name || !b.currency) return NextResponse.json({ error: "Nombre y moneda requeridos" }, { status: 400 });
  const [row] = await db.insert(creditLines).values({
    name: b.name, description: b.description || null, currency: b.currency,
    annualRate: String(b.annualRate ?? 24), monthlyRate: String(b.monthlyRate ?? 1.8),
    penaltyDailyRate: String(b.penaltyDailyRate ?? 0.15),
    dueDay: Number(b.dueDay ?? 5), graceDays: Number(b.graceDays ?? 3),
    minAmount: String(b.minAmount ?? 100), maxAmount: String(b.maxAmount ?? 10000),
    minTerm: Number(b.minTerm ?? 3), maxTerm: Number(b.maxTerm ?? 36),
    isActive: b.isActive !== false,
  }).returning();
  return NextResponse.json({ line: row });
}
export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const b = await req.json();
  if (!b.id) return NextResponse.json({ error: "id requerido" }, { status: 400 });
  const [row] = await db.update(creditLines).set({
    name: b.name, description: b.description || null, currency: b.currency,
    annualRate: String(b.annualRate), monthlyRate: String(b.monthlyRate),
    penaltyDailyRate: String(b.penaltyDailyRate),
    dueDay: Number(b.dueDay), graceDays: Number(b.graceDays),
    minAmount: String(b.minAmount), maxAmount: String(b.maxAmount),
    minTerm: Number(b.minTerm), maxTerm: Number(b.maxTerm),
    isActive: b.isActive !== false, updatedAt: new Date(),
  }).where(eq(creditLines.id, b.id)).returning();
  return NextResponse.json({ line: row });
}
export async function DELETE(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const { id } = await req.json();
  await db.delete(creditLines).where(eq(creditLines.id, id));
  return NextResponse.json({ ok: true });
}
