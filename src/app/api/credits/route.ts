import { NextResponse } from "next/server";
import { desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { clients, creditLines, credits } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  let rows;
  if (me.role === "cliente") {
    const myClients = await db.select().from(clients).where(eq(clients.email, me.email));
    const ids = myClients.map((client) => client.id);
    const all = await db.select().from(credits).where(notInArray(credits.status, ["pendiente", "rechazado"])).orderBy(desc(credits.id));
    rows = all.filter((credit) => ids.includes(credit.clientId));
  } else {
    rows = await db.select().from(credits).where(notInArray(credits.status, ["pendiente", "rechazado"])).orderBy(desc(credits.id));
  }
  const [allClients, allLines] = await Promise.all([
    db.select().from(clients),
    db.select().from(creditLines),
  ]);
  const enriched = rows.map((credit) => ({
    ...credit,
    client: allClients.find((client) => client.id === credit.clientId) || null,
    line: allLines.find((line) => line.id === credit.creditLineId) || null,
  }));
  return NextResponse.json({ credits: enriched });
}

export async function POST() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json({ error: "Las solicitudes se crean desde /api/credit-applications" }, { status: 410 });
}

export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0 || !body.action) {
    return NextResponse.json({ error: "id y action requeridos" }, { status: 400 });
  }
  const [credit] = await db.select().from(credits).where(eq(credits.id, id)).limit(1);
  if (!credit) return NextResponse.json({ error: "Crédito no encontrado" }, { status: 404 });

  if (body.action === "cancel") {
    if (credit.status !== "activo") return NextResponse.json({ error: "Solo se pueden cancelar créditos activos" }, { status: 409 });
    const status = "cancelado";
    await db.update(credits).set({ status, reviewedBy: me.id, updatedAt: new Date() }).where(eq(credits.id, id));
    const [updated] = await db.select().from(credits).where(eq(credits.id, id)).limit(1);
    return NextResponse.json({ credit: updated });
  }

  return NextResponse.json({ error: "Las solicitudes se resuelven desde /api/credit-applications" }, { status: 410 });
}
