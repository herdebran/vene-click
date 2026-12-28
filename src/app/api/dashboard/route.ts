import { NextResponse } from "next/server";
import { db } from "@/db";
import { credits, installments, clients, creditApplications, creditLines, payments } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { calculateInstallmentBalance } from "@/lib/finance";

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const allCredits = await db.select().from(credits);
  const allApplications = await db.select().from(creditApplications);
  const allInst = await db.select().from(installments);
  const allClients = await db.select().from(clients);
  const allLines = await db.select().from(creditLines);
  const allPayments = await db.select().from(payments);

  let creditsScope = allCredits.filter((credit) => credit.status !== "pendiente" && credit.status !== "rechazado");
  let instScope = allInst;
  let applicationsScope = allApplications;
  if (me.role === "cliente") {
    const mine = allClients.filter((c) => c.email === me.email);
    const ids = mine.map((c) => c.id);
    creditsScope = creditsScope.filter((c) => ids.includes(c.clientId));
    const cids = creditsScope.map((c) => c.id);
    instScope = allInst.filter((i) => cids.includes(i.creditId));
    applicationsScope = allApplications.filter((application) => application.applicantUserId === me.id || application.applicantEmail.toLowerCase() === me.email.toLowerCase());
  }

  const today = new Date();
  let totalMora = 0, overdueCount = 0, collected = 0, pendingTotal = 0;
  for (const inst of instScope) {
    const cred = allCredits.find((c) => c.id === inst.creditId);
    if (!cred) continue;
    collected += Number(inst.paidAmount);
    const installmentPayments = allPayments.filter((payment) => payment.installmentId === inst.id);
    const balance = calculateInstallmentBalance({
      total: Number(inst.total), basePaid: Number(inst.basePaidAmount),
      penaltyPaid: Number(inst.penaltyPaidAmount), penaltyForgiven: Number(inst.penaltyForgivenAmount),
      penaltyDailyPct: Number(cred.penaltyDailySnapshot), dueDate: new Date(inst.dueDate),
      graceDays: cred.graceDaysSnapshot,
      basePayments: installmentPayments.map((payment) => ({ amount: Number(payment.installmentApplied), paidAt: new Date(payment.paidAt) })),
      asOf: today, paidDate: inst.paidDate ? new Date(inst.paidDate) : null,
    });
    if (!balance.isPaid && balance.lateDays > 0) {
      totalMora += balance.penaltyBalance;
      overdueCount++;
    }
    pendingTotal += balance.totalBalance;
  }
  const byCurrency: Record<string, { count: number; amount: number }> = {};
  for (const c of creditsScope) {
    const cur = c.currencySnapshot;
    if (!byCurrency[cur]) byCurrency[cur] = { count: 0, amount: 0 };
    byCurrency[cur].count++;
    byCurrency[cur].amount += Number(c.approvedAmount || c.requestedAmount);
  }
  return NextResponse.json({
    stats: {
      totalCredits: creditsScope.length,
      active: creditsScope.filter((c) => c.status === "activo").length,
      pending: applicationsScope.filter((application) => application.status === "pendiente").length,
      totalClients: me.role === "asesor" ? allClients.length : allClients.filter((c) => c.email === me.email).length,
      totalLines: allLines.length,
      overdueCount, totalMora, collected, pendingTotal,
      byCurrency,
      totalPayments: allPayments.length,
    },
  });
}
