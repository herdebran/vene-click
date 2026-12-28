import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { creditLineProducts, creditLines } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

type ProductInput = {
  id?: number;
  name: string;
  description: string | null;
  price: string;
};

function parseProducts(value: unknown): ProductInput[] | null {
  if (!Array.isArray(value)) return null;
  const products: ProductInput[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const product = item as Record<string, unknown>;
    const name = typeof product.name === "string" ? product.name.trim() : "";
    const price = Number(product.price);
    const id = product.id === undefined ? undefined : Number(product.id);
    if (!name || name.length > 255 || !Number.isFinite(price) || price <= 0) return null;
    if (id !== undefined && (!Number.isInteger(id) || id <= 0)) return null;

    products.push({
      ...(id === undefined ? {} : { id }),
      name,
      description: typeof product.description === "string" && product.description.trim()
        ? product.description.trim()
        : null,
      price: price.toFixed(2),
    });
  }

  return products;
}

function parseProductType(value: unknown): "cash" | "product" | null {
  if (value === undefined) return "cash";
  return value === "cash" || value === "product" ? value : null;
}

function parseRepaymentFrequency(value: unknown): "monthly" | "biweekly" | null {
  if (value === undefined) return "monthly";
  return value === "monthly" || value === "biweekly" ? value : null;
}

export async function GET() {
  await ensureSeed();
  const [lines, products] = await Promise.all([
    db.select().from(creditLines).orderBy(creditLines.id),
    db.select().from(creditLineProducts).where(eq(creditLineProducts.isActive, true)),
  ]);
  const productsByLine = new Map<number, typeof products>();
  for (const product of products) {
    const lineProducts = productsByLine.get(product.creditLineId) ?? [];
    lineProducts.push(product);
    productsByLine.set(product.creditLineId, lineProducts);
  }

  return NextResponse.json({
    lines: lines.map((line) => ({ ...line, products: productsByLine.get(line.id) ?? [] })),
  });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });

  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const productType = parseProductType(body.productType);
  const repaymentFrequency = parseRepaymentFrequency(body.repaymentFrequency);
  const products = productType === "product" ? parseProducts(body.products) : [];
  if (productType === null) return NextResponse.json({ error: "Tipo de línea no válido" }, { status: 400 });
  if (repaymentFrequency === null) return NextResponse.json({ error: "Frecuencia de pago no válida" }, { status: 400 });
  if (!name || !body.currency) return NextResponse.json({ error: "Nombre y moneda requeridos" }, { status: 400 });
  const dueDay = Number(body.dueDay ?? 10);
  const firstDueMinimumDays = Number(body.firstDueMinimumDays ?? (repaymentFrequency === "biweekly" ? 15 : 40));
  const graceDays = Number(body.graceDays ?? 3);
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31 || !Number.isInteger(firstDueMinimumDays) || firstDueMinimumDays < 1 || firstDueMinimumDays > 365 || !Number.isInteger(graceDays) || graceDays < 0 || graceDays > 90) {
    return NextResponse.json({ error: "Configuración de vencimiento no válida" }, { status: 400 });
  }
  if (products === null || (productType === "product" && products.length === 0)) {
    return NextResponse.json({ error: "Agregá al menos un producto con nombre y precio válido" }, { status: 400 });
  }

  const lineId = await db.transaction(async (tx) => {
    const [inserted] = await tx.insert(creditLines).values({
      name, productType, description: body.description || null, currency: body.currency,
      repaymentFrequency, firstDueMinimumDays,
      annualRate: String(body.annualRate ?? 24), monthlyRate: String(body.monthlyRate ?? 1.8),
      penaltyDailyRate: String(body.penaltyDailyRate ?? 0.15),
      dueDay, graceDays,
      minAmount: String(body.minAmount ?? 100), maxAmount: String(body.maxAmount ?? 10000),
      minTerm: Number(body.minTerm ?? 3), maxTerm: Number(body.maxTerm ?? 36),
      isActive: body.isActive !== false,
    }).$returningId();

    if (products.length > 0) {
      await tx.insert(creditLineProducts).values(products.map((product) => ({ ...product, creditLineId: inserted.id })));
    }
    return inserted.id;
  });

  const [line] = await db.select().from(creditLines).where(eq(creditLines.id, lineId)).limit(1);
  const lineProducts = await db.select().from(creditLineProducts).where(
    and(eq(creditLineProducts.creditLineId, lineId), eq(creditLineProducts.isActive, true)),
  );
  return NextResponse.json({ line: { ...line, products: lineProducts } }, { status: 201 });
}

export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });

  const body = await req.json();
  const id = Number(body.id);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const productType = parseProductType(body.productType);
  const repaymentFrequency = parseRepaymentFrequency(body.repaymentFrequency);
  const products = productType === "product" ? parseProducts(body.products) : [];
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "id requerido" }, { status: 400 });
  if (productType === null) return NextResponse.json({ error: "Tipo de línea no válido" }, { status: 400 });
  if (repaymentFrequency === null) return NextResponse.json({ error: "Frecuencia de pago no válida" }, { status: 400 });
  if (!name || !body.currency) return NextResponse.json({ error: "Nombre y moneda requeridos" }, { status: 400 });
  const dueDay = Number(body.dueDay ?? 10);
  const firstDueMinimumDays = Number(body.firstDueMinimumDays ?? (repaymentFrequency === "biweekly" ? 15 : 40));
  const graceDays = Number(body.graceDays ?? 3);
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31 || !Number.isInteger(firstDueMinimumDays) || firstDueMinimumDays < 1 || firstDueMinimumDays > 365 || !Number.isInteger(graceDays) || graceDays < 0 || graceDays > 90) {
    return NextResponse.json({ error: "Configuración de vencimiento no válida" }, { status: 400 });
  }
  if (products === null || (productType === "product" && products.length === 0)) {
    return NextResponse.json({ error: "Agregá al menos un producto con nombre y precio válido" }, { status: 400 });
  }

  const [existingLine] = await db.select().from(creditLines).where(eq(creditLines.id, id)).limit(1);
  if (!existingLine) return NextResponse.json({ error: "Línea no encontrada" }, { status: 404 });

  await db.transaction(async (tx) => {
    await tx.update(creditLines).set({
      name, productType, description: body.description || null, currency: body.currency,
      repaymentFrequency, firstDueMinimumDays,
      annualRate: String(body.annualRate), monthlyRate: String(body.monthlyRate),
      penaltyDailyRate: String(body.penaltyDailyRate), dueDay,
      graceDays, minAmount: String(body.minAmount), maxAmount: String(body.maxAmount),
      minTerm: Number(body.minTerm), maxTerm: Number(body.maxTerm),
      isActive: body.isActive !== false, updatedAt: new Date(),
    }).where(eq(creditLines.id, id));

    const existingProducts = await tx.select().from(creditLineProducts).where(eq(creditLineProducts.creditLineId, id));
    await tx.update(creditLineProducts).set({ isActive: false, updatedAt: new Date() })
      .where(eq(creditLineProducts.creditLineId, id));

    for (const product of products) {
      const existing = product.id === undefined ? undefined : existingProducts.find((item) => item.id === product.id);
      if (existing) {
        await tx.update(creditLineProducts).set({
          name: product.name, description: product.description, price: product.price,
          isActive: true, updatedAt: new Date(),
        }).where(and(eq(creditLineProducts.id, existing.id), eq(creditLineProducts.creditLineId, id)));
      } else {
        await tx.insert(creditLineProducts).values({
          creditLineId: id, name: product.name, description: product.description,
          price: product.price, isActive: true,
        });
      }
    }
  });

  const [line] = await db.select().from(creditLines).where(eq(creditLines.id, id)).limit(1);
  const lineProducts = await db.select().from(creditLineProducts).where(
    and(eq(creditLineProducts.creditLineId, id), eq(creditLineProducts.isActive, true)),
  );
  return NextResponse.json({ line: { ...line, products: lineProducts } });
}

export async function DELETE(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores" }, { status: 403 });
  const { id } = await req.json();
  await db.delete(creditLines).where(eq(creditLines.id, id));
  return NextResponse.json({ ok: true });
}
