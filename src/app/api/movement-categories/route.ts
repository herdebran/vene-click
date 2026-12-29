import { NextResponse } from "next/server";
import { db } from "@/db";
import { movementCategories } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  return NextResponse.json({ categories: await db.select().from(movementCategories).orderBy(movementCategories.name) });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (me?.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) return NextResponse.json({ error: "Nombre de rubro requerido (hasta 120 caracteres)" }, { status: 400 });
  try {
    const [category] = await db.insert(movementCategories).values({ name }).$returningId();
    return NextResponse.json({ category: { id: category.id, name } }, { status: 201 });
  } catch (error) {
    const cause = (error as { cause?: { code?: string }; code?: string });
    if (cause.code === "ER_DUP_ENTRY" || cause.cause?.code === "ER_DUP_ENTRY") {
      return NextResponse.json({ error: "Ya existe un rubro con ese nombre" }, { status: 409 });
    }
    throw error;
  }
}