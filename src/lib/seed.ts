import { db } from "@/db";
import { users, creditLines, creditLineProducts, clients, credits, installments, payments } from "@/db/schema";
import { hashPassword } from "./auth";
import { buildSchedule } from "./finance";
import { eq, inArray } from "drizzle-orm";

let seeded = false;

export async function ensureSeed() {
  if (seeded) return;
  seeded = true;
  
  try {
    // 1. Verificar si ya hay datos
    const existing = await db.select({ id: users.id }).from(users).limit(1);
    if (existing.length > 0) {
      console.log("⚠️ La base de datos YA tiene datos. Omitiendo seed para evitar duplicados.");
      console.log("💡 Si quieres reiniciar, vacía las tablas manualmente y vuelve a ejecutar.");
      return;
    }

    console.log("✅ Base de datos vacía. Iniciando inserción de datos demo...");

    // 2. Insertar usuarios
    await db.insert(users).values([
      { email: "asesor@demo.com", passwordHash: hashPassword("asesor123"), fullName: "Valentina Rojas", role: "asesor", dni: "20123456" },
      { email: "cliente@demo.com", passwordHash: hashPassword("cliente123"), fullName: "Martín Gómez", role: "cliente", dni: "30111222" },
    ]);

    // 3. Obtener usuarios insertados (Reemplazo seguro de .returning() para MySQL)
    const insertedUsers = await db.select().from(users).where(
      inArray(users.email, ["asesor@demo.com", "cliente@demo.com"])
    );
    const asesor = insertedUsers.find(u => u.email === "asesor@demo.com")!;
    const clienteUser = insertedUsers.find(u => u.email === "cliente@demo.com")!;

    // 4. Insertar líneas de crédito
    await db.insert(creditLines).values([
      { name: "Crédito Personal USD", description: "Crédito en dólares para gastos personales, aprobación en 48h.", currency: "USD", annualRate: "24.0000", monthlyRate: "1.8090", penaltyDailyRate: "0.1500", dueDay: 5, graceDays: 3, minAmount: "200.00", maxAmount: "15000.00", minTerm: 3, maxTerm: 36, isActive: true },
      { name: "Crédito Bolívares VES", description: "Línea en bolívares con ajuste por inflación.", currency: "VES", annualRate: "36.0000", monthlyRate: "2.5950", penaltyDailyRate: "0.2000", dueDay: 10, graceDays: 5, minAmount: "5000.00", maxAmount: "500000.00", minTerm: 3, maxTerm: 24, isActive: true },
      { name: "Crédito Pesos ARS", description: "Financiación en pesos argentinos para compras.", currency: "ARS", annualRate: "48.0000", monthlyRate: "3.2740", penaltyDailyRate: "0.2500", dueDay: 15, graceDays: 3, minAmount: "50000.00", maxAmount: "3000000.00", minTerm: 3, maxTerm: 18, isActive: true },
      { name: "Crédito Premium USD", description: "Tasa preferencial para clientes con historial.", currency: "USD", annualRate: "15.0000", monthlyRate: "1.1710", penaltyDailyRate: "0.1000", dueDay: 1, graceDays: 5, minAmount: "1000.00", maxAmount: "50000.00", minTerm: 6, maxTerm: 60, isActive: true },
      { name: "Financiación de celulares USD", productType: "product", description: "Financiación de teléfonos con precio fijo por producto.", currency: "USD", annualRate: "18.0000", monthlyRate: "1.3888", penaltyDailyRate: "0.1500", dueDay: 5, graceDays: 3, minAmount: "100.00", maxAmount: "10000.00", minTerm: 3, maxTerm: 24, isActive: true },
      { name: "Préstamo Quincenal USD", description: "Cuotas con vencimiento los días 15 y fin de mes.", currency: "USD", repaymentFrequency: "biweekly", firstDueMinimumDays: 15, annualRate: "24.0000", monthlyRate: "1.8090", penaltyDailyRate: "0.1500", dueDay: 10, graceDays: 3, minAmount: "200.00", maxAmount: "15000.00", minTerm: 3, maxTerm: 24, isActive: true },
    ]);

    const lines = await db.select().from(creditLines).where(
      inArray(creditLines.name, ["Crédito Personal USD", "Crédito Bolívares VES", "Crédito Pesos ARS", "Crédito Premium USD", "Financiación de celulares USD", "Préstamo Quincenal USD"])
    );
    const line0 = lines.find(l => l.name === "Crédito Personal USD")!;
    const line1 = lines.find(l => l.name === "Crédito Bolívares VES")!;
    const line2 = lines.find(l => l.name === "Crédito Pesos ARS")!;
    const phoneLine = lines.find(l => l.name === "Financiación de celulares USD")!;
    await db.insert(creditLineProducts).values([
      { creditLineId: phoneLine.id, name: "Smartphone gama media", description: "128 GB de almacenamiento.", price: "450.00" },
      { creditLineId: phoneLine.id, name: "Smartphone gama alta", description: "256 GB de almacenamiento.", price: "900.00" },
      { creditLineId: phoneLine.id, name: "Teléfono plegable", description: "Modelo plegable con 256 GB.", price: "1450.00" },
    ]);

    // 5. Insertar clientes
    await db.insert(clients).values([
      { dni: "30111222", firstName: "Martín", lastName: "Gómez", email: "cliente@demo.com", phone: "+54 11 5555-0101", address: "Av. Corrientes 1234, CABA", rif: "20-30111222-1", userId: clienteUser.id },
      { dni: "28444555", firstName: "Lucía", lastName: "Fernández", email: "lucia.fernandez@mail.com", phone: "+58 412 555-0199", address: "Urb. Los Palos Grandes, Caracas", rif: "J-28444555-2" },
      { dni: "19888777", firstName: "Diego", lastName: "Torres", email: "diego.torres@mail.com", phone: "+58 414 555-0142", address: "Av. Bolívar, Valencia", rif: "V-19888777-3" },
      { dni: "33555666", firstName: "Sofía", lastName: "Méndez", email: "sofia.mendez@mail.com", phone: "+54 11 5555-7788", address: "Palermo, Buenos Aires", rif: "27-33555666-4" },
      { dni: "24111222", firstName: "Andrés", lastName: "Pérez", email: "andres.perez@mail.com", phone: "+58 424 555-0111", address: "Chacao, Caracas", rif: "V-24111222-5" },
    ]);

    const demoClients = await db.select().from(clients).where(
      inArray(clients.dni, ["30111222", "28444555", "19888777", "33555666", "24111222"])
    );
    const client0 = demoClients.find(c => c.dni === "30111222")!;
    const client1 = demoClients.find(c => c.dni === "28444555")!;
    const client3 = demoClients.find(c => c.dni === "33555666")!;

    // 6. Insertar Crédito activo con cuotas (Martín Gómez)
    const start = new Date(); start.setMonth(start.getMonth() - 4);
    await db.insert(credits).values({
      clientId: client0.id, creditLineId: line0.id,
      requestedAmount: "3000.00", approvedAmount: "3000.00", termMonths: 12,
      status: "activo", currencySnapshot: line0.currency, annualRateSnapshot: line0.annualRate,
      monthlyRateSnapshot: line0.monthlyRate,
      penaltyDailySnapshot: line0.penaltyDailyRate, dueDaySnapshot: line0.dueDay,
      repaymentFrequencySnapshot: line0.repaymentFrequency,
      firstDueMinimumDaysSnapshot: line0.firstDueMinimumDays, graceDaysSnapshot: line0.graceDays, startDate: start,
    });

    const cred = (await db.select().from(credits).where(eq(credits.clientId, client0.id)))[0];
    const sched = buildSchedule(3000, 24, 12, line0.dueDay, start);
    
    const instRows = sched.map((s, idx) => ({
      creditId: cred.id, number: s.number, dueDate: s.dueDate,
      principal: String(s.principal), interest: String(s.interest), total: String(s.total),
      penalty: "0.00", paidAmount: idx < 2 ? String(s.total) : "0.00",
      basePaidAmount: idx < 2 ? String(s.total) : "0.00",
      status: idx < 2 ? "pagada" : idx === 2 ? "vencida" : "pendiente",
      paidDate: idx < 2 ? s.dueDate : null,
    }));
    
    await db.insert(installments).values(instRows);
    
    const insertedInst = await db.select().from(installments).where(eq(installments.creditId, cred.id));
    
    await db.insert(payments).values([
      { installmentId: insertedInst[0].id, creditId: cred.id, amount: String(sched[0].total), installmentApplied: String(sched[0].total), method: "transferencia", notes: "Pago demo" },
      { installmentId: insertedInst[1].id, creditId: cred.id, amount: String(sched[1].total), installmentApplied: String(sched[1].total), method: "debito", notes: "Pago demo" },
    ]);

    // 7. Solicitud pendiente (Lucía Fernández)
    await db.insert(credits).values({
      clientId: client1.id, creditLineId: line1.id,
      requestedAmount: "80000.00", termMonths: 12, status: "pendiente",
      currencySnapshot: "VES", annualRateSnapshot: "36.0000",
      monthlyRateSnapshot: line1.monthlyRate,
      penaltyDailySnapshot: "0.2000", dueDaySnapshot: line1.dueDay,
      repaymentFrequencySnapshot: line1.repaymentFrequency,
      firstDueMinimumDaysSnapshot: line1.firstDueMinimumDays, graceDaysSnapshot: line1.graceDays,
      notes: "Solicita para equipamiento de local",
    });

    // 8. Crédito activo en ARS (Sofía Méndez)
    const start2 = new Date(); start2.setMonth(start2.getMonth() - 2);
    await db.insert(credits).values({
      clientId: client3.id, creditLineId: line2.id,
      requestedAmount: "600000.00", approvedAmount: "600000.00", termMonths: 12,
      status: "activo", currencySnapshot: line2.currency, annualRateSnapshot: line2.annualRate,
      monthlyRateSnapshot: line2.monthlyRate,
      penaltyDailySnapshot: line2.penaltyDailyRate, dueDaySnapshot: line2.dueDay,
      repaymentFrequencySnapshot: line2.repaymentFrequency,
      firstDueMinimumDaysSnapshot: line2.firstDueMinimumDays, graceDaysSnapshot: line2.graceDays, startDate: start2,
    });

    const cred2 = (await db.select().from(credits).where(eq(credits.clientId, client3.id)))[0];
    const sched2 = buildSchedule(600000, 48, 12, line2.dueDay, start2);
    
    await db.insert(installments).values(sched2.map((s, idx) => ({
      creditId: cred2.id, number: s.number, dueDate: s.dueDate,
      principal: String(s.principal), interest: String(s.interest), total: String(s.total),
      penalty: "0.00", paidAmount: idx === 0 ? String(s.total) : "0.00",
      basePaidAmount: idx === 0 ? String(s.total) : "0.00",
      status: idx === 0 ? "pagada" : "pendiente", paidDate: idx === 0 ? s.dueDate : null,
    })));

    console.log("🎉 ¡Seed completado exitosamente! Todos los datos demo fueron insertados.");
  } catch (e) {
    console.error("❌ Error fatal en el seed:", e);
  }
}