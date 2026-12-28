import { NextResponse } from "next/server";
import { db } from "@/db";
import { installments, credits, clients, payments } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { daysOverdue, calcPenalty } from "@/lib/finance";

export async function GET(req: Request) {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const url = new URL(req.url);
  const creditId = url.searchParams.get("creditId");
  let rows;
  if (creditId) rows = await db.select().from(installments).where(eq(installments.creditId, Number(creditId))).orderBy(asc(installments.number));
  else rows = await db.select().from(installments).orderBy(asc(installments.dueDate));

  // Calcular mora en vivo
  const allCredits = await db.select().from(credits);
  const allClients = await db.select().from(clients);
  const today = new Date();
  const enriched = rows.map((inst) => {
    const cred = allCredits.find((c) => c.id === inst.creditId);
    const client = cred ? allClients.find((c) => c.id === cred.clientId) : null;
    const days = daysOverdue(new Date(inst.dueDate), today);
    const isPaid = inst.status === "pagada";
    const penalty = !isPaid && days > 0 && cred ? calcPenalty(Number(inst.total), Number(cred.penaltyDailySnapshot), days) : 0;
    const effectiveStatus = isPaid ? "pagada" : days > 0 ? "vencida" : inst.status;
    return { ...inst, credit: cred || null, client: client || null, daysOverdue: days, computedPenalty: penalty, effectiveStatus };
  });
  // Cliente solo ve sus cuotas
  if (me.role === "cliente") {
    const mine = await db.select().from(clients).where(eq(clients.email, me.email));
    const ids = mine.map((c) => c.id);
    return NextResponse.json({ installments: enriched.filter((e) => e.credit && ids.includes(e.credit.clientId)) });
  }
  return NextResponse.json({ installments: enriched });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const b = await req.json();
  if (!b.installmentId || !b.amount) return NextResponse.json({ error: "Cuota y monto requeridos" }, { status: 400 });
  const rows = await db.select().from(installments).where(eq(installments.id, b.installmentId)).limit(1);
  const inst = rows[0];
  if (!inst) return NextResponse.json({ error: "Cuota no encontrada" }, { status: 404 });
  const amount = Number(b.amount);
  const newPaid = Number(inst.paidAmount) + amount;
  const total = Number(inst.total) + Number(inst.penalty || 0);
  const status = newPaid >= total ? "pagada" : newPaid > 0 ? "parcial" : "pendiente";
  const [updated] = await db.update(installments).set({
    paidAmount: String(newPaid), status, paidDate: status === "pagada" ? new Date() : inst.paidDate,
  }).where(eq(installments.id, inst.id)).returning();
  const [pay] = await db.insert(payments).values({
    installmentId: inst.id, creditId: inst.creditId, amount: String(amount),
    method: b.method || "transferencia", notes: b.notes || null, createdBy: me.id,
  }).returning();
  return NextResponse.json({ installment: updated, payment: pay });
}
