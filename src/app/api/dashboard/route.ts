import { NextResponse } from "next/server";
import { db } from "@/db";
import { credits, installments, clients, creditLines, payments } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { daysOverdue, calcPenalty } from "@/lib/finance";

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const allCredits = await db.select().from(credits);
  const allInst = await db.select().from(installments);
  const allClients = await db.select().from(clients);
  const allLines = await db.select().from(creditLines);
  const allPayments = await db.select().from(payments);

  let creditsScope = allCredits;
  let instScope = allInst;
  if (me.role === "cliente") {
    const mine = allClients.filter((c) => c.email === me.email);
    const ids = mine.map((c) => c.id);
    creditsScope = allCredits.filter((c) => ids.includes(c.clientId));
    const cids = creditsScope.map((c) => c.id);
    instScope = allInst.filter((i) => cids.includes(i.creditId));
  }

  const today = new Date();
  let totalMora = 0, overdueCount = 0, collected = 0, pendingTotal = 0;
  for (const inst of instScope) {
    const cred = allCredits.find((c) => c.id === inst.creditId);
    collected += Number(inst.paidAmount);
    if (inst.status !== "pagada") {
      const days = daysOverdue(new Date(inst.dueDate), today);
      if (days > 0 && cred) { totalMora += calcPenalty(Number(inst.total), Number(cred.penaltyDailySnapshot), days); overdueCount++; }
      pendingTotal += Number(inst.total) - Number(inst.paidAmount);
    }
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
      pending: creditsScope.filter((c) => c.status === "pendiente").length,
      totalClients: me.role === "asesor" ? allClients.length : allClients.filter((c) => c.email === me.email).length,
      totalLines: allLines.length,
      overdueCount, totalMora, collected, pendingTotal,
      byCurrency,
      totalPayments: allPayments.length,
    },
  });
}
