import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { accountMovements, moneyAccounts } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const accounts = await db.select({
    id: moneyAccounts.id, name: moneyAccounts.name, description: moneyAccounts.description,
    currency: moneyAccounts.currency, isActive: moneyAccounts.isActive,
    balance: sql<string>`coalesce((select sum(case when direction = 'ingreso' then amount else -amount end) from account_movements where account_id = ${moneyAccounts.id}), 0)`,
    movementCount: sql<number>`(select count(*) from account_movements where account_id = ${moneyAccounts.id})`,
  }).from(moneyAccounts).orderBy(moneyAccounts.name);
  return NextResponse.json({ accounts });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120 || !["USD", "VES", "ARS"].includes(body.currency)) {
    return NextResponse.json({ error: "Nombre y moneda válidos requeridos" }, { status: 400 });
  }
  const [account] = await db.insert(moneyAccounts).values({
    name, currency: body.currency,
    description: typeof body.description === "string" ? body.description.trim() || null : null,
  }).$returningId();
  return NextResponse.json({ id: account.id }, { status: 201 });
}

export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const id = Number(body.id);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!Number.isInteger(id) || id <= 0 || !name || name.length > 120 || typeof body.isActive !== "boolean") {
    return NextResponse.json({ error: "Datos de cuenta inválidos" }, { status: 400 });
  }
  return db.transaction(async (tx) => {
    const [account] = await tx.select().from(moneyAccounts).where(eq(moneyAccounts.id, id)).for("update");
    if (!account) return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
    if (body.currency !== undefined && body.currency !== account.currency) {
      return NextResponse.json({ error: "La moneda de una cuenta no se puede cambiar" }, { status: 400 });
    }
    await tx.update(moneyAccounts).set({ name, isActive: body.isActive,
      description: typeof body.description === "string" ? body.description.trim() || null : null,
    }).where(eq(moneyAccounts.id, id));
    return NextResponse.json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Cuenta inválida" }, { status: 400 });
  return db.transaction(async (tx) => {
    const [account] = await tx.select().from(moneyAccounts).where(eq(moneyAccounts.id, id)).for("update");
    if (!account) return NextResponse.json({ error: "Cuenta no encontrada" }, { status: 404 });
    const [movement] = await tx.select({ id: accountMovements.id }).from(accountMovements).where(eq(accountMovements.accountId, id)).limit(1);
    if (movement) return NextResponse.json({ error: "La cuenta tiene movimientos: desactivala en lugar de eliminarla" }, { status: 409 });
    await tx.delete(moneyAccounts).where(eq(moneyAccounts.id, id));
    return NextResponse.json({ ok: true });
  });
}