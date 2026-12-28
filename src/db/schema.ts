/**
 * ARQUITECTURA DE PERSISTENCIA — Adaptada para MariaDB/MySQL
 * -----------------------------------------------------
 * Este schema usa SOLO tipos portables:
 *  - VARCHAR / TEXT / DECIMAL(14,2) / INT / BOOLEAN / TIMESTAMP
 *  - Sin enums nativos, sin JSONB, sin arrays, sin UUID PG: todo es VARCHAR + INT
 *  - Dinero siempre DECIMAL(14,2) (nunca FLOAT) para precisión financiera
 *  - Fechas TIMESTAMP
 *  - Índices y FKs estándar SQL
 */
import { 
  mysqlTable, 
  int, 
  varchar, 
  text, 
  decimal, 
  boolean, 
  timestamp 
} from "drizzle-orm/mysql-core";

// ─── USERS (auth) ───
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 512 }).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("cliente"), // asesor | cliente
  dni: varchar("dni", { length: 30 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── LÍNEAS DE CRÉDITO (configurables por gestor) ───
export const creditLines = mysqlTable("credit_lines", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  productType: varchar("product_type", { length: 20 }).notNull().default("cash"), // cash | product
  repaymentFrequency: varchar("repayment_frequency", { length: 20 }).notNull().default("monthly"), // monthly | biweekly
  description: text("description"),
  currency: varchar("currency", { length: 10 }).notNull().default("USD"), // USD | VES | ARS
  // Tasas en % — DECIMAL para precisión
  annualRate: decimal("annual_rate", { precision: 8, scale: 4 }).notNull().default("24.0000"), // TEA %
  monthlyRate: decimal("monthly_rate", { precision: 8, scale: 4 }).notNull().default("2.0000"), // TEM %
  penaltyDailyRate: decimal("penalty_daily_rate", { precision: 8, scale: 4 }).notNull().default("0.1500"), // % diario punitorio
  dueDay: int("due_day").notNull().default(10), // día de vencimiento mensual, ajustado al fin de mes cuando corresponda
  firstDueMinimumDays: int("first_due_minimum_days").notNull().default(40),
  graceDays: int("grace_days").notNull().default(3),
  minAmount: decimal("min_amount", { precision: 14, scale: 2 }).notNull().default("100.00"),
  maxAmount: decimal("max_amount", { precision: 14, scale: 2 }).notNull().default("10000.00"),
  minTerm: int("min_term").notNull().default(3),
  maxTerm: int("max_term").notNull().default(36),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── PRODUCTOS FINANCIADOS POR LÍNEA ───
export const creditLineProducts = mysqlTable("credit_line_products", {
  id: int("id").autoincrement().primaryKey(),
  creditLineId: int("credit_line_id").notNull().references(() => creditLines.id),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  price: decimal("price", { precision: 14, scale: 2 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── CLIENTES ───
export const clients = mysqlTable("clients", {
  id: int("id").autoincrement().primaryKey(),
  dni: varchar("dni", { length: 30 }).notNull().unique(),
  firstName: varchar("first_name", { length: 120 }).notNull(),
  lastName: varchar("last_name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  address: varchar("address", { length: 500 }),
  rif: varchar("rif", { length: 30 }),
  userId: int("user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── CRÉDITOS / SOLICITUDES ───
export const credits = mysqlTable("credits", {
  id: int("id").autoincrement().primaryKey(),
  clientId: int("client_id").notNull().references(() => clients.id),
  creditLineId: int("credit_line_id").notNull().references(() => creditLines.id),
  productId: int("product_id").references(() => creditLineProducts.id),
  productNameSnapshot: varchar("product_name_snapshot", { length: 255 }),
  productPriceSnapshot: decimal("product_price_snapshot", { precision: 14, scale: 2 }),
  requestedAmount: decimal("requested_amount", { precision: 14, scale: 2 }).notNull(),
  approvedAmount: decimal("approved_amount", { precision: 14, scale: 2 }),
  termMonths: int("term_months").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pendiente"), // pendiente|aprobado|rechazado|activo|cancelado
  // Snapshots para inmutabilidad histórica (si cambia la línea, el crédito no cambia)
  currencySnapshot: varchar("currency_snapshot", { length: 10 }).notNull().default("USD"),
  annualRateSnapshot: decimal("annual_rate_snapshot", { precision: 8, scale: 4 }).notNull().default("24.0000"),
  monthlyRateSnapshot: decimal("monthly_rate_snapshot", { precision: 8, scale: 4 }).notNull().default("2.0000"),
  penaltyDailySnapshot: decimal("penalty_daily_snapshot", { precision: 8, scale: 4 }).notNull().default("0.1500"),
  dueDaySnapshot: int("due_day_snapshot").notNull().default(5),
  repaymentFrequencySnapshot: varchar("repayment_frequency_snapshot", { length: 20 }).notNull().default("monthly"),
  firstDueMinimumDaysSnapshot: int("first_due_minimum_days_snapshot").notNull().default(40),
  graceDaysSnapshot: int("grace_days_snapshot").notNull().default(3),
  startDate: timestamp("start_date"),
  notes: text("notes"),
  reviewedBy: int("reviewed_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── SOLICITUDES DE CRÉDITO (se convierten en créditos solo al aprobarse) ───
export const creditApplications = mysqlTable("credit_applications", {
  id: int("id").autoincrement().primaryKey(),
  applicantUserId: int("applicant_user_id").references(() => users.id),
  submittedByUserId: int("submitted_by_user_id").references(() => users.id),
  applicantEmail: varchar("applicant_email", { length: 255 }).notNull(),
  dni: varchar("dni", { length: 30 }).notNull(),
  firstName: varchar("first_name", { length: 120 }).notNull(),
  lastName: varchar("last_name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  address: varchar("address", { length: 500 }),
  rif: varchar("rif", { length: 30 }),
  creditLineId: int("credit_line_id").notNull().references(() => creditLines.id),
  productId: int("product_id").references(() => creditLineProducts.id),
  productNameSnapshot: varchar("product_name_snapshot", { length: 255 }),
  productPriceSnapshot: decimal("product_price_snapshot", { precision: 14, scale: 2 }),
  requestedAmount: decimal("requested_amount", { precision: 14, scale: 2 }).notNull(),
  requestedTerm: int("requested_term").notNull(),
  currencySnapshot: varchar("currency_snapshot", { length: 10 }).notNull(),
  annualRateSnapshot: decimal("annual_rate_snapshot", { precision: 8, scale: 4 }).notNull(),
  monthlyRateSnapshot: decimal("monthly_rate_snapshot", { precision: 8, scale: 4 }).notNull(),
  penaltyDailySnapshot: decimal("penalty_daily_snapshot", { precision: 8, scale: 4 }).notNull(),
  dueDaySnapshot: int("due_day_snapshot").notNull(),
  repaymentFrequencySnapshot: varchar("repayment_frequency_snapshot", { length: 20 }).notNull(),
  firstDueMinimumDaysSnapshot: int("first_due_minimum_days_snapshot").notNull(),
  graceDaysSnapshot: int("grace_days_snapshot").notNull(),
  minAmountSnapshot: decimal("min_amount_snapshot", { precision: 14, scale: 2 }).notNull(),
  maxAmountSnapshot: decimal("max_amount_snapshot", { precision: 14, scale: 2 }).notNull(),
  minTermSnapshot: int("min_term_snapshot").notNull(),
  maxTermSnapshot: int("max_term_snapshot").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pendiente"), // pendiente | aceptada | rechazada
  approvedProductId: int("approved_product_id").references(() => creditLineProducts.id),
  approvedProductNameSnapshot: varchar("approved_product_name_snapshot", { length: 255 }),
  approvedProductPriceSnapshot: decimal("approved_product_price_snapshot", { precision: 14, scale: 2 }),
  approvedAmount: decimal("approved_amount", { precision: 14, scale: 2 }),
  approvedTerm: int("approved_term"),
  creditId: int("credit_id").references(() => credits.id),
  reviewNotes: text("review_notes"),
  reviewedBy: int("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ─── CUOTAS ───
export const installments = mysqlTable("installments", {
  id: int("id").autoincrement().primaryKey(),
  creditId: int("credit_id").notNull().references(() => credits.id),
  number: int("number").notNull(),
  dueDate: timestamp("due_date").notNull(),
  principal: decimal("principal", { precision: 14, scale: 2 }).notNull(),
  interest: decimal("interest", { precision: 14, scale: 2 }).notNull(),
  total: decimal("total", { precision: 14, scale: 2 }).notNull(),
  penalty: decimal("penalty", { precision: 14, scale: 2 }).notNull().default("0.00"),
  paidAmount: decimal("paid_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  basePaidAmount: decimal("base_paid_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  penaltyPaidAmount: decimal("penalty_paid_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  penaltyForgivenAmount: decimal("penalty_forgiven_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
  status: varchar("status", { length: 20 }).notNull().default("pendiente"), // pendiente|pagada|vencida|parcial
  paidDate: timestamp("paid_date"),
});

// ─── PAGOS ───
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  installmentId: int("installment_id").notNull().references(() => installments.id),
  creditId: int("credit_id").notNull().references(() => credits.id),
  paymentBatchId: varchar("payment_batch_id", { length: 36 }),
  amount: decimal("amount", { precision: 14, scale: 2 }).notNull(),
  installmentApplied: decimal("installment_applied", { precision: 14, scale: 2 }).notNull().default("0.00"),
  penaltyApplied: decimal("penalty_applied", { precision: 14, scale: 2 }).notNull().default("0.00"),
  penaltyForgiven: decimal("penalty_forgiven", { precision: 14, scale: 2 }).notNull().default("0.00"),
  method: varchar("method", { length: 30 }).notNull().default("transferencia"), // transferencia|efectivo|tarjeta|debito
  notes: text("notes"),
  createdBy: int("created_by").references(() => users.id),
  paidAt: timestamp("paid_at").defaultNow().notNull(),
});