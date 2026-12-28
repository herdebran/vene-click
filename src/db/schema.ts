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
  description: text("description"),
  currency: varchar("currency", { length: 10 }).notNull().default("USD"), // USD | VES | ARS
  // Tasas en % — DECIMAL para precisión
  annualRate: decimal("annual_rate", { precision: 8, scale: 4 }).notNull().default("24.0000"), // TEA %
  monthlyRate: decimal("monthly_rate", { precision: 8, scale: 4 }).notNull().default("2.0000"), // TEM %
  penaltyDailyRate: decimal("penalty_daily_rate", { precision: 8, scale: 4 }).notNull().default("0.1500"), // % diario punitorio
  dueDay: int("due_day").notNull().default(5), // 1-28 día de vencimiento mensual
  graceDays: int("grace_days").notNull().default(3),
  minAmount: decimal("min_amount", { precision: 14, scale: 2 }).notNull().default("100.00"),
  maxAmount: decimal("max_amount", { precision: 14, scale: 2 }).notNull().default("10000.00"),
  minTerm: int("min_term").notNull().default(3),
  maxTerm: int("max_term").notNull().default(36),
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
  requestedAmount: decimal("requested_amount", { precision: 14, scale: 2 }).notNull(),
  approvedAmount: decimal("approved_amount", { precision: 14, scale: 2 }),
  termMonths: int("term_months").notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pendiente"), // pendiente|aprobado|rechazado|activo|cancelado
  // Snapshots para inmutabilidad histórica (si cambia la línea, el crédito no cambia)
  currencySnapshot: varchar("currency_snapshot", { length: 10 }).notNull().default("USD"),
  annualRateSnapshot: decimal("annual_rate_snapshot", { precision: 8, scale: 4 }).notNull().default("24.0000"),
  penaltyDailySnapshot: decimal("penalty_daily_snapshot", { precision: 8, scale: 4 }).notNull().default("0.1500"),
  dueDaySnapshot: int("due_day_snapshot").notNull().default(5),
  startDate: timestamp("start_date"),
  notes: text("notes"),
  reviewedBy: int("reviewed_by").references(() => users.id),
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
  status: varchar("status", { length: 20 }).notNull().default("pendiente"), // pendiente|pagada|vencida|parcial
  paidDate: timestamp("paid_date"),
});

// ─── PAGOS ───
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  installmentId: int("installment_id").notNull().references(() => installments.id),
  creditId: int("credit_id").notNull().references(() => credits.id),
  amount: decimal("amount", { precision: 14, scale: 2 }).notNull(),
  method: varchar("method", { length: 30 }).notNull().default("transferencia"), // transferencia|efectivo|tarjeta|debito
  notes: text("notes"),
  createdBy: int("created_by").references(() => users.id),
  paidAt: timestamp("paid_at").defaultNow().notNull(),
});