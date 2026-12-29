import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { accountMovements, moneyAccounts, installments, credits, clients, payments } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { calcAccruedPenalty, calculateInstallmentBalance, round2 } from "@/lib/finance";
import { allocatePayment } from "@/lib/payments";
import { moneyToCents, centsToMoney, validateOperatingAccount } from "@/lib/accounts";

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
  const allPayments = await db.select().from(payments);
  const today = new Date();
  const enriched = rows.map((inst) => {
    const cred = allCredits.find((c) => c.id === inst.creditId);
    const client = cred ? allClients.find((c) => c.id === cred.clientId) : null;
    const installmentPayments = allPayments.filter((payment) => payment.installmentId === inst.id);
    const balance = cred ? calculateInstallmentBalance({
      total: Number(inst.total), basePaid: Number(inst.basePaidAmount),
      penaltyPaid: Number(inst.penaltyPaidAmount), penaltyForgiven: Number(inst.penaltyForgivenAmount),
      penaltyDailyPct: Number(cred.penaltyDailySnapshot), dueDate: new Date(inst.dueDate),
      graceDays: cred.graceDaysSnapshot,
      basePayments: installmentPayments.map((payment) => ({ amount: Number(payment.installmentApplied), paidAt: new Date(payment.paidAt) })),
      asOf: today, paidDate: inst.paidDate ? new Date(inst.paidDate) : null,
    }) : { baseBalance: Number(inst.total), accruedPenalty: 0, penaltyBalance: 0, totalBalance: Number(inst.total), lateDays: 0, isPaid: false };
    const effectiveStatus = balance.isPaid ? "pagada" : balance.lateDays > 0 ? "vencida" : Number(inst.paidAmount) > 0 || Number(inst.penaltyForgivenAmount) > 0 ? "parcial" : inst.status;
    return {
      ...inst, credit: cred || null, client: client || null,
      daysOverdue: balance.lateDays, computedPenalty: balance.penaltyBalance,
      accruedPenalty: balance.accruedPenalty, baseBalance: balance.baseBalance,
      totalBalance: balance.totalBalance, effectiveStatus,
      paymentHistory: me.role === "asesor" ? installmentPayments.map((payment) => ({
        id: payment.id, paymentBatchId: payment.paymentBatchId, amount: payment.amount,
        installmentApplied: payment.installmentApplied, penaltyApplied: payment.penaltyApplied,
        penaltyForgiven: payment.penaltyForgiven, method: payment.method, notes: payment.notes,
        createdBy: payment.createdBy, paidAt: payment.paidAt,
      })) : [],
    };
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
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores pueden registrar pagos" }, { status: 403 });
  const body = await req.json();
  const installmentId = Number(body.installmentId);
  const amount = Number(body.amount);
  const amountCents = moneyToCents(body.amount);
  const accountId = Number(body.accountId);
  const penaltyForgiven = Number(body.penaltyForgiven ?? 0);
  const methods = ["transferencia", "efectivo", "tarjeta", "debito"];
  if (!Number.isInteger(installmentId) || installmentId <= 0 || !Number.isFinite(amount) || amount < 0 || !Number.isFinite(penaltyForgiven) || penaltyForgiven < 0) {
    return NextResponse.json({ error: "Cuota, pago y perdón deben ser válidos" }, { status: 400 });
  }
  if (body.method !== undefined && !methods.includes(body.method)) {
    return NextResponse.json({ error: "Método de pago no válido" }, { status: 400 });
  }
  if (amountCents === null || !Number.isInteger(accountId) || accountId <= 0) {
    return NextResponse.json({ error: "Monto válido (hasta dos decimales) y cuenta de cobro obligatorios" }, { status: 400 });
  }

  const paymentBatchId = randomUUID();
  try {
    const result = await db.transaction(async (tx) => {
      const [selected] = await tx.select().from(installments).where(eq(installments.id, installmentId)).limit(1);
      if (!selected) throw new Error("Cuota no encontrada");
      const [credit] = await tx.select().from(credits).where(eq(credits.id, selected.creditId)).limit(1).for("update");
      if (!credit) throw new Error("Crédito no encontrado");
      const [account] = await tx.select().from(moneyAccounts).where(eq(moneyAccounts.id, accountId)).for("update");
      const accountError = validateOperatingAccount(account, credit.currencySnapshot);
      if (accountError) throw new RangeError(accountError);

      const creditInstallments = await tx.select().from(installments)
        .where(eq(installments.creditId, credit.id)).orderBy(asc(installments.dueDate)).for("update");
      const selectedIndex = creditInstallments.findIndex((item) => item.id === selected.id);
      const paymentHistory = await tx.select().from(payments).where(eq(payments.creditId, credit.id)).for("update");
      const now = new Date();
      const candidates = creditInstallments.slice(selectedIndex).map((inst) => {
        const installmentPayments = paymentHistory.filter((payment) => payment.installmentId === inst.id);
        const accruedPenalty = calcAccruedPenalty(
          Number(inst.total), Number(credit.penaltyDailySnapshot), new Date(inst.dueDate),
          credit.graceDaysSnapshot, now,
          installmentPayments.map((payment) => ({ amount: Number(payment.installmentApplied), paidAt: new Date(payment.paidAt) })),
        );
        return {
          installment: inst,
          balance: {
            installmentId: inst.id,
            total: Number(inst.total),
            basePaid: Number(inst.basePaidAmount),
            penaltyAccrued: accruedPenalty,
            penaltyPaid: Number(inst.penaltyPaidAmount),
            penaltyForgiven: Number(inst.penaltyForgivenAmount),
          },
        };
      }).filter(({ balance }) => balance.total > balance.basePaid || balance.penaltyAccrued > balance.penaltyPaid + balance.penaltyForgiven);

      if (!candidates.some(({ balance }) => balance.installmentId === selected.id)) throw new Error("La cuota ya está saldada");
      const allocations = allocatePayment(
        amount, candidates.map(({ balance }) => balance), selected.id, penaltyForgiven,
      );
      const changed = [];
      const createdPayments = [];
      for (const allocation of allocations) {
        const candidate = candidates.find(({ installment }) => installment.id === allocation.installmentId)!;
        const inst = candidate.installment;
        const basePaidAmount = round2(Number(inst.basePaidAmount) + allocation.installmentApplied);
        const penaltyPaidAmount = round2(Number(inst.penaltyPaidAmount) + allocation.penaltyApplied);
        const penaltyForgivenAmount = round2(Number(inst.penaltyForgivenAmount) + allocation.penaltyForgiven);
        const baseBalance = round2(Math.max(0, Number(inst.total) - basePaidAmount));
        const penaltyBalance = round2(Math.max(0, candidate.balance.penaltyAccrued - penaltyPaidAmount - penaltyForgivenAmount));
        const isPaid = baseBalance === 0 && penaltyBalance === 0;

        await tx.update(installments).set({
          paidAmount: String(round2(Number(inst.paidAmount) + allocation.amount)),
          basePaidAmount: String(basePaidAmount), penaltyPaidAmount: String(penaltyPaidAmount),
          penaltyForgivenAmount: String(penaltyForgivenAmount),
          status: isPaid ? "pagada" : basePaidAmount > 0 || penaltyPaidAmount > 0 || penaltyForgivenAmount > 0 ? "parcial" : "pendiente",
          paidDate: isPaid ? now : null,
        }).where(eq(installments.id, inst.id));

        const [createdPayment] = await tx.insert(payments).values({
          installmentId: inst.id, creditId: credit.id, paymentBatchId,
          amount: String(allocation.amount), installmentApplied: String(allocation.installmentApplied),
          penaltyApplied: String(allocation.penaltyApplied), penaltyForgiven: String(allocation.penaltyForgiven),
          method: body.method || "transferencia", notes: body.notes || null, createdBy: me.id, paidAt: now,
        }).$returningId();
        const [payment] = await tx.select().from(payments).where(eq(payments.id, createdPayment.id)).limit(1);
        const [updated] = await tx.select().from(installments).where(eq(installments.id, inst.id)).limit(1);
        changed.push(updated);
        createdPayments.push(payment);
      }
      if (amountCents > 0) {
        await tx.insert(accountMovements).values({
          accountId, direction: "ingreso", amount: centsToMoney(amountCents), occurredAt: now,
          source: "cobro", paymentBatchId, comment: typeof body.notes === "string" ? body.notes.trim() || null : null,
          createdBy: me.id,
        });
      }
      return { installments: changed, payments: createdPayments };
    });
    return NextResponse.json({ ...result, paymentBatchId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo registrar el pago";
    const status = error instanceof RangeError ? 400
      : message.includes("no encontrada") || message.includes("no encontrado") ? 404
        : message.includes("ya está saldada") ? 409
          : 500;
    return NextResponse.json({ error: status === 500 ? "No se pudo registrar el pago" : message }, { status });
  }
}
