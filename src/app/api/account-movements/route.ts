import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accountMovements, moneyAccounts, movementCategories, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { accountHistory, centsToMoney, moneyToCents, parseMovementDate } from "@/lib/accounts";

export async function GET(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const params = new URL(req.url).searchParams;
  const accountId = Number(params.get("accountId"));
  if (!Number.isInteger(accountId) || accountId <= 0) return NextResponse.json({ error: "Cuenta requerida" }, { status: 400 });
  const from = params.get("from") || "";
  const to = params.get("to") || "";
  if ((from && !parseMovementDate(from)) || (to && !parseMovementDate(to)) || (from && to && from > to)) {
    return NextResponse.json({ error: "Rango de fechas inválido: desde no puede ser posterior a hasta" }, { status: 400 });
  }
  const movements = await db.select({
    id: accountMovements.id, accountId: accountMovements.accountId, categoryId: accountMovements.categoryId,
    direction: accountMovements.direction, amount: accountMovements.amount, occurredAt: accountMovements.occurredAt,
    comment: accountMovements.comment, source: accountMovements.source, creditId: accountMovements.creditId,
    paymentBatchId: accountMovements.paymentBatchId, categoryName: movementCategories.name, createdByName: users.fullName,
  }).from(accountMovements).leftJoin(movementCategories, eq(accountMovements.categoryId, movementCategories.id))
    .innerJoin(users, eq(accountMovements.createdBy, users.id))
    .where(eq(accountMovements.accountId, accountId)).orderBy(desc(accountMovements.occurredAt), desc(accountMovements.id));
  return NextResponse.json(accountHistory(movements, from, to));
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const accountId = Number(body.accountId);
  const categoryId = Number(body.categoryId);
  const cents = moneyToCents(body.amount);
  const occurredAt = parseMovementDate(body.date);
  if (!Number.isInteger(accountId) || accountId <= 0 || !Number.isInteger(categoryId) || categoryId <= 0 ||
    cents === null || cents <= 0 || !occurredAt || !["ingreso", "egreso"].includes(body.direction)) {
    return NextResponse.json({ error: "Cuenta, rubro, fecha y monto positivo (hasta dos decimales) obligatorios" }, { status: 400 });
  }
  return db.transaction(async (tx) => {
    const [account] = await tx.select().from(moneyAccounts).where(eq(moneyAccounts.id, accountId)).for("update");
    if (!account || !account.isActive) return NextResponse.json({ error: "Seleccioná una cuenta activa" }, { status: 400 });
    const [category] = await tx.select().from(movementCategories).where(eq(movementCategories.id, categoryId));
    if (!category) return NextResponse.json({ error: "Rubro no encontrado" }, { status: 400 });
    const [movement] = await tx.insert(accountMovements).values({
      accountId, categoryId, direction: body.direction, amount: centsToMoney(cents), occurredAt,
      comment: typeof body.comment === "string" ? body.comment.trim() || null : null,
      source: "manual", createdBy: me.id,
    }).$returningId();
    return NextResponse.json({ id: movement.id }, { status: 201 });
  });
}