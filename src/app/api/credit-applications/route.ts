import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accountMovements, moneyAccounts, clients, creditApplications, creditLineProducts, creditLines, credits, installments, users } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import { buildSchedule } from "@/lib/finance";
import { normalizeApplicantEmail, resolveApplicantIdentity, validateApprovedConditions } from "@/lib/credit-applications";
import { validateOperatingAccount } from "@/lib/accounts";

class ApplicationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function GET() {
  await ensureSeed();
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const [allApplications, allLines, allProducts] = await Promise.all([
    db.select().from(creditApplications).orderBy(desc(creditApplications.id)),
    db.select().from(creditLines),
    db.select().from(creditLineProducts).where(eq(creditLineProducts.isActive, true)),
  ]);
  const applications = me.role === "asesor"
    ? allApplications
    : allApplications.filter((application) =>
      application.applicantUserId === me.id || normalizeApplicantEmail(application.applicantEmail) === normalizeApplicantEmail(me.email),
    );

  return NextResponse.json({
    applications: applications.map((application) => {
      const line = allLines.find((item) => item.id === application.creditLineId);
      const products = allProducts.filter((product) => product.creditLineId === application.creditLineId);
      if (me.role === "asesor") return { ...application, line: line ? { ...line, products } : null };
      const {
        applicantUserId: _applicantUserId,
        submittedByUserId: _submittedByUserId,
        reviewedBy: _reviewedBy,
        reviewNotes: _reviewNotes,
        ...publicApplication
      } = application;
      return { ...publicApplication, line: line ? { ...line, products } : null };
    }),
  });
}

export async function POST(req: Request) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = await req.json();
  const applicantEmail = me.role === "cliente"
    ? normalizeApplicantEmail(me.email)
    : normalizeApplicantEmail(typeof body.applicantEmail === "string" ? body.applicantEmail : "");
  const dni = typeof body.dni === "string" ? body.dni.trim() : "";
  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const creditLineId = Number(body.creditLineId);
  const requestedTerm = Number(body.requestedTerm);
  if (!validEmail(applicantEmail) || !dni || !firstName || !lastName || !phone) {
    return NextResponse.json({ error: "Correo, DNI, nombre, apellido y teléfono son requeridos" }, { status: 400 });
  }
  if (!Number.isInteger(creditLineId) || creditLineId <= 0 || !Number.isInteger(requestedTerm)) {
    return NextResponse.json({ error: "Línea y plazo válidos requeridos" }, { status: 400 });
  }

  const [line] = await db.select().from(creditLines).where(eq(creditLines.id, creditLineId)).limit(1);
  if (!line || !line.isActive) return NextResponse.json({ error: "Línea no disponible" }, { status: 404 });
  if (requestedTerm < line.minTerm || requestedTerm > line.maxTerm) {
    return NextResponse.json({ error: `El plazo debe estar entre ${line.minTerm} y ${line.maxTerm} cuotas` }, { status: 400 });
  }

  let productId: number | null = null;
  let productNameSnapshot: string | null = null;
  let productPriceSnapshot: string | null = null;
  let requestedAmount = Number(body.requestedAmount);
  if (line.productType === "product") {
    productId = Number(body.productId);
    const [product] = await db.select().from(creditLineProducts).where(and(
      eq(creditLineProducts.id, productId), eq(creditLineProducts.creditLineId, line.id), eq(creditLineProducts.isActive, true),
    )).limit(1);
    if (!product) return NextResponse.json({ error: "Seleccioná un producto disponible para esta línea" }, { status: 400 });
    requestedAmount = Number(product.price);
    productNameSnapshot = product.name;
    productPriceSnapshot = product.price;
  }
  if (!Number.isFinite(requestedAmount) || requestedAmount < Number(line.minAmount) || requestedAmount > Number(line.maxAmount)) {
    return NextResponse.json({ error: "El monto debe respetar los límites configurados en la línea" }, { status: 400 });
  }

  const [account] = await db.select().from(users).where(eq(users.email, applicantEmail)).limit(1);
  const applicantUserId = me.role === "cliente" ? me.id : account?.role === "cliente" ? account.id : null;
  const [created] = await db.insert(creditApplications).values({
    applicantUserId, submittedByUserId: me.id, applicantEmail, dni, firstName, lastName, phone,
    address: typeof body.address === "string" && body.address.trim() ? body.address.trim() : null,
    rif: typeof body.rif === "string" && body.rif.trim() ? body.rif.trim() : null,
    creditLineId: line.id, productId, productNameSnapshot, productPriceSnapshot,
    requestedAmount: requestedAmount.toFixed(2), requestedTerm,
    currencySnapshot: line.currency, annualRateSnapshot: line.annualRate, monthlyRateSnapshot: line.monthlyRate,
    penaltyDailySnapshot: line.penaltyDailyRate, dueDaySnapshot: line.dueDay,
    repaymentFrequencySnapshot: line.repaymentFrequency,
    firstDueMinimumDaysSnapshot: line.firstDueMinimumDays, graceDaysSnapshot: line.graceDays,
    minAmountSnapshot: line.minAmount, maxAmountSnapshot: line.maxAmount,
    minTermSnapshot: line.minTerm, maxTermSnapshot: line.maxTerm,
    status: "pendiente", notes: typeof body.notes === "string" ? body.notes.trim() || null : null,
  }).$returningId();
  const [application] = await db.select().from(creditApplications)
    .where(eq(creditApplications.id, created.id)).limit(1);
  return NextResponse.json({ application }, { status: 201 });
}

export async function PUT(req: Request) {
  const me = await getSessionUser();
  if (!me || me.role !== "asesor") return NextResponse.json({ error: "Solo asesores pueden resolver solicitudes" }, { status: 403 });
  const body = await req.json();
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0 || !["approve", "reject"].includes(body.action)) {
    return NextResponse.json({ error: "Solicitud y acción válidas requeridas" }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [application] = await tx.select().from(creditApplications)
        .where(eq(creditApplications.id, id)).limit(1).for("update");
      if (!application) throw new ApplicationError("Solicitud no encontrada", 404);
      if (application.status !== "pendiente") throw new ApplicationError("La solicitud ya fue resuelta", 409);
      const now = new Date();

      if (body.action === "reject") {
        await tx.update(creditApplications).set({
          status: "rechazada", reviewNotes: typeof body.reviewNotes === "string" ? body.reviewNotes.trim() || null : null,
          reviewedBy: me.id, reviewedAt: now, updatedAt: now,
        }).where(eq(creditApplications.id, id));
        return { applicationId: id, status: "rechazada", creditId: null };
      }

      const applicantEmail = normalizeApplicantEmail(
        typeof body.applicantEmail === "string" ? body.applicantEmail : application.applicantEmail,
      );
      const dni = typeof body.dni === "string" ? body.dni.trim() : application.dni;
      if (!validEmail(applicantEmail) || !dni) throw new ApplicationError("Correo y DNI válidos requeridos", 400);

      const approvedAmount = Number(body.approvedAmount);
      const approvedTerm = Number(body.approvedTerm);
      const [line] = await tx.select().from(creditLines).where(eq(creditLines.id, application.creditLineId)).limit(1);
      if (!line) throw new ApplicationError("La línea de crédito ya no existe", 409);
      const conditionsError = validateApprovedConditions({
        amount: approvedAmount, term: approvedTerm,
        minAmount: Number(application.minAmountSnapshot), maxAmount: Number(application.maxAmountSnapshot),
        minTerm: application.minTermSnapshot, maxTerm: application.maxTermSnapshot,
      });
      if (conditionsError) throw new ApplicationError(conditionsError, 400);

      let disbursementAccountId: number | null = null;
      if (line.productType === "cash") {
        const accountId = Number(body.accountId);
        if (!Number.isInteger(accountId) || accountId <= 0) throw new ApplicationError("Seleccioná la cuenta de desembolso", 400);
        const [moneyAccount] = await tx.select().from(moneyAccounts).where(eq(moneyAccounts.id, accountId)).for("update");
        const accountError = validateOperatingAccount(moneyAccount, application.currencySnapshot);
        if (accountError) throw new ApplicationError(accountError, 400);
        disbursementAccountId = accountId;
      }

      let approvedProductId: number | null = null;
      let approvedProductNameSnapshot: string | null = null;
      let approvedProductPriceSnapshot: string | null = null;
      if (line.productType === "product") {
        approvedProductId = body.approvedProductId === undefined || body.approvedProductId === null || body.approvedProductId === ""
          ? application.productId
          : Number(body.approvedProductId);
        if (!approvedProductId || !Number.isInteger(approvedProductId)) {
          throw new ApplicationError("Seleccioná el producto asociado al crédito", 400);
        }
        if (approvedProductId === application.productId) {
          approvedProductNameSnapshot = application.productNameSnapshot;
          approvedProductPriceSnapshot = application.productPriceSnapshot;
        } else {
          const [product] = await tx.select().from(creditLineProducts).where(and(
            eq(creditLineProducts.id, approvedProductId),
            eq(creditLineProducts.creditLineId, application.creditLineId),
            eq(creditLineProducts.isActive, true),
          )).limit(1);
          if (!product) throw new ApplicationError("El producto aprobado debe pertenecer a la línea y estar activo", 400);
          approvedProductNameSnapshot = product.name;
          approvedProductPriceSnapshot = product.price;
        }
      }

      const emailMatches = await tx.select().from(clients).where(eq(clients.email, applicantEmail));
      const [dniMatch] = await tx.select().from(clients).where(eq(clients.dni, dni)).limit(1);
      const [account] = await tx.select().from(users).where(eq(users.email, applicantEmail)).limit(1);
      const linkedUserId = emailMatches[0]?.userId;
      const [linkedUser] = linkedUserId
        ? await tx.select().from(users).where(eq(users.id, linkedUserId)).limit(1)
        : [undefined];
      const identity = resolveApplicantIdentity({
        email: applicantEmail, dni, emailMatches, dniMatch: dniMatch || null,
        account: account || null, linkedAccountEmail: linkedUser?.email || null,
      });
      if (identity.error) throw new ApplicationError(identity.error, 409);

      let clientId = identity.clientId;
      if (clientId) {
        await tx.update(clients).set({
          dni, firstName: application.firstName, lastName: application.lastName,
          email: applicantEmail, phone: application.phone, address: application.address,
          rif: application.rif, userId: identity.userId,
        }).where(eq(clients.id, clientId));
      } else {
        const [createdClient] = await tx.insert(clients).values({
          dni, firstName: application.firstName, lastName: application.lastName,
          email: applicantEmail, phone: application.phone, address: application.address,
          rif: application.rif, userId: identity.userId,
        }).$returningId();
        clientId = createdClient.id;
      }
      if (identity.userId && account?.role === "cliente" && !account.dni) {
        await tx.update(users).set({ dni }).where(eq(users.id, identity.userId));
      }

      const startDate = now;
      const schedule = buildSchedule(
        approvedAmount, Number(application.annualRateSnapshot), approvedTerm,
        application.dueDaySnapshot, startDate,
        application.repaymentFrequencySnapshot as "monthly" | "biweekly",
        application.firstDueMinimumDaysSnapshot,
        application.repaymentFrequencySnapshot === "biweekly" ? Number(application.monthlyRateSnapshot) : undefined,
      );
      const [createdCredit] = await tx.insert(credits).values({
        clientId, creditLineId: application.creditLineId, productId: approvedProductId,
        productNameSnapshot: approvedProductNameSnapshot, productPriceSnapshot: approvedProductPriceSnapshot,
        requestedAmount: application.requestedAmount, approvedAmount: approvedAmount.toFixed(2),
        termMonths: approvedTerm, status: "activo", currencySnapshot: application.currencySnapshot,
        annualRateSnapshot: application.annualRateSnapshot, monthlyRateSnapshot: application.monthlyRateSnapshot,
        penaltyDailySnapshot: application.penaltyDailySnapshot, dueDaySnapshot: application.dueDaySnapshot,
        repaymentFrequencySnapshot: application.repaymentFrequencySnapshot,
        firstDueMinimumDaysSnapshot: application.firstDueMinimumDaysSnapshot,
        graceDaysSnapshot: application.graceDaysSnapshot, startDate, notes: application.notes,
        reviewedBy: me.id, updatedAt: now,
      }).$returningId();
      if (disbursementAccountId !== null) {
        await tx.insert(accountMovements).values({
          accountId: disbursementAccountId, direction: "egreso", amount: approvedAmount.toFixed(2),
          occurredAt: now, source: "desembolso", creditId: createdCredit.id, createdBy: me.id,
        });
      }
      await tx.insert(installments).values(schedule.map((row) => ({
        creditId: createdCredit.id, number: row.number, dueDate: row.dueDate,
        principal: String(row.principal), interest: String(row.interest), total: String(row.total),
        penalty: "0.00", paidAmount: "0.00", basePaidAmount: "0.00", status: "pendiente",
      })));
      await tx.update(creditApplications).set({
        applicantEmail, applicantUserId: identity.userId, dni, status: "aceptada",
        approvedProductId, approvedProductNameSnapshot, approvedProductPriceSnapshot,
        approvedAmount: approvedAmount.toFixed(2), approvedTerm, creditId: createdCredit.id,
        reviewNotes: typeof body.reviewNotes === "string" ? body.reviewNotes.trim() || null : null,
        reviewedBy: me.id, reviewedAt: now, updatedAt: now,
      }).where(eq(creditApplications.id, id));

      return { applicationId: id, status: "aceptada", creditId: createdCredit.id };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof ApplicationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error resolviendo solicitud de crédito:", error);
    return NextResponse.json({ error: "No se pudo resolver la solicitud" }, { status: 500 });
  }
}