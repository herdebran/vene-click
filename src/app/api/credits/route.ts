import { NextResponse } from "next/server";
import { db } from "@/db";
import { credits, clients, creditLines, installments } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { buildSchedule } from "@/lib/finance";

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  let rows;
  if (me.role === "cliente") {
    // Solo créditos del cliente vinculado por email o dni
    const myClients = await db.select().from(clients).where(eq(clients.email, me.email));
    const ids = myClients.map((c) => c.id);
    const all = await db.select().from(credits).orderBy(desc(credits.id));
    rows = all.filter((c) => ids.includes(c.clientId));
  } else {
    rows = await db.select().from(credits).orderBy(desc(credits.id));
  }
  // Enriquecer con cliente + línea
  const allClients = await db.select().from(clients);
  const allLines = await db.select().from(creditLines);
  const enriched = rows.map((c) => ({
    ...c,
    client: allClients.find((x) => x.id === c.clientId) || null,
    line: allLines.find((x) => x.id === c.creditLineId) || null,
  }));
  return NextResponse.json({ credits: enriched });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const b = await req.json();
  // Cliente final: solo puede solicitar a su nombre (se resuelve por email)
  let clientId = b.clientId;
  if (me.role === "cliente") {
    const mine = await db.select().from(clients).where(eq(clients.email, me.email)).limit(1);
    if (mine[0]) clientId = mine[0].id;
    else if (!clientId) {
      // Crear ficha automáticamente desde datos del formulario
      const [nc] = await db.insert(clients).values({
        dni: b.dni || me.dni || "00000000", firstName: b.firstName || me.fullName.split(" ")[0],
        lastName: b.lastName || me.fullName.split(" ").slice(1).join(" ") || "—",
        email: me.email, phone: b.phone || "—", address: b.address || null, rif: b.rif || null, userId: me.id,
      }).returning();
      clientId = nc.id;
    }
  }
  if (!clientId || !b.creditLineId || !b.requestedAmount || !b.termMonths)
    return NextResponse.json({ error: "Cliente, línea, monto y plazo requeridos" }, { status: 400 });
  const lines = await db.select().from(creditLines).where(eq(creditLines.id, b.creditLineId)).limit(1);
  const line = lines[0];
  if (!line) return NextResponse.json({ error: "Línea no encontrada" }, { status: 404 });
  const [row] = await db.insert(credits).values({
    clientId, creditLineId: line.id,
    requestedAmount: String(b.requestedAmount), termMonths: Number(b.termMonths),
    status: "pendiente", currencySnapshot: line.currency,
    annualRateSnapshot: line.annualRate, penaltyDailySnapshot: line.penaltyDailyRate,
    dueDaySnapshot: line.dueDay, notes: b.notes || null,
  }).returning();
  return NextResponse.json({ credit: row });
}

export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const b = await req.json();
  if (!b.id || !b.action) return NextResponse.json({ error: "id y action requeridos" }, { status: 400 });
  const rows = await db.select().from(credits).where(eq(credits.id, b.id)).limit(1);
  const cred = rows[0];
  if (!cred) return NextResponse.json({ error: "Crédito no encontrado" }, { status: 404 });

  if (b.action === "approve") {
    const approvedAmount = String(b.approvedAmount || cred.requestedAmount);
    const start = new Date();
    const [updated] = await db.update(credits).set({
      status: "activo", approvedAmount, startDate: start, reviewedBy: me.id, updatedAt: new Date(),
    }).where(eq(credits.id, b.id)).returning();
    // Generar cuotas (sistema francés)
    const sched = buildSchedule(Number(approvedAmount), Number(cred.annualRateSnapshot), cred.termMonths, cred.dueDaySnapshot, start);
    await db.insert(installments).values(sched.map((s) => ({
      creditId: cred.id, number: s.number, dueDate: s.dueDate,
      principal: String(s.principal), interest: String(s.interest), total: String(s.total),
      penalty: "0.00", paidAmount: "0.00", status: "pendiente",
    })));
    return NextResponse.json({ credit: updated });
  }
  if (b.action === "reject") {
    const [updated] = await db.update(credits).set({ status: "rechazado", reviewedBy: me.id, updatedAt: new Date() }).where(eq(credits.id, b.id)).returning();
    return NextResponse.json({ credit: updated });
  }
  if (b.action === "cancel") {
    const [updated] = await db.update(credits).set({ status: "cancelado", updatedAt: new Date() }).where(eq(credits.id, b.id)).returning();
    return NextResponse.json({ credit: updated });
  }
  return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
}
