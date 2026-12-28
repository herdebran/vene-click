// Motor financiero: sistema francés + punitorio diario por mora
export function monthlyRateFromAnnual(annualPct: number) {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}
export function calcInstallment(principal: number, annualPct: number, months: number) {
  const i = monthlyRateFromAnnual(annualPct);
  return calcInstallmentAtRate(principal, i, months);
}
function calcInstallmentAtRate(principal: number, rate: number, periods: number) {
  const i = rate;
  if (i <= 0) return principal / periods;
  return (principal * i) / (1 - Math.pow(1 + i, -periods));
}
export type RepaymentFrequency = "monthly" | "biweekly";
export type BasePaymentEvent = { amount: number; paidAt: Date };
export type InstallmentBalanceInput = {
  total: number;
  basePaid: number;
  penaltyPaid: number;
  penaltyForgiven: number;
  penaltyDailyPct: number;
  dueDate: Date;
  graceDays: number;
  basePayments: BasePaymentEvent[];
  asOf?: Date;
  paidDate?: Date | null;
};

function calendarDate(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addCalendarDays(date: Date, days: number) {
  const result = calendarDate(date);
  result.setDate(result.getDate() + days);
  return result;
}

function monthlyDueDate(year: number, month: number, dueDay: number) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(dueDay, lastDay));
}

function firstMonthlyDueDate(notBefore: Date, dueDay: number) {
  let year = notBefore.getFullYear();
  let month = notBefore.getMonth();
  let dueDate = monthlyDueDate(year, month, dueDay);
  if (dueDate < notBefore) dueDate = monthlyDueDate(year, month + 1, dueDay);
  return dueDate;
}

function firstBiweeklyDueDate(notBefore: Date) {
  const year = notBefore.getFullYear();
  const month = notBefore.getMonth();
  const midMonth = new Date(year, month, 15);
  const monthEnd = new Date(year, month + 1, 0);
  if (notBefore <= midMonth) return midMonth;
  if (notBefore <= monthEnd) return monthEnd;
  return new Date(year, month + 1, 15);
}

function nextBiweeklyDueDate(current: Date) {
  return current.getDate() === 15
    ? new Date(current.getFullYear(), current.getMonth() + 1, 0)
    : new Date(current.getFullYear(), current.getMonth() + 1, 15);
}

export function buildSchedule(
  principal: number,
  annualPct: number,
  installmentsCount: number,
  dueDay: number,
  startDate: Date,
  frequency: RepaymentFrequency = "monthly",
  minFirstDueDays = 40,
  periodicRatePct?: number,
) {
  if (!Number.isInteger(installmentsCount) || installmentsCount < 1) {
    throw new RangeError("El plazo debe ser al menos una cuota");
  }
  const i = periodicRatePct === undefined ? monthlyRateFromAnnual(annualPct) : periodicRatePct / 100;
  const pmt = calcInstallmentAtRate(principal, i, installmentsCount);
  let balance = principal;
  const rows: { number: number; dueDate: Date; principal: number; interest: number; total: number }[] = [];
  const firstPossibleDate = addCalendarDays(startDate, minFirstDueDays);
  let due = frequency === "biweekly"
    ? firstBiweeklyDueDate(firstPossibleDate)
    : firstMonthlyDueDate(firstPossibleDate, dueDay);
  for (let n = 1; n <= installmentsCount; n++) {
    const interest = balance * i;
    let princ = pmt - interest;
    if (n === installmentsCount) princ = balance;
    const total = princ + interest;
    rows.push({ number: n, dueDate: new Date(due), principal: round2(princ), interest: round2(interest), total: round2(total) });
    balance -= princ;
    due = frequency === "biweekly"
      ? nextBiweeklyDueDate(due)
      : monthlyDueDate(due.getFullYear(), due.getMonth() + 1, dueDay);
  }
  return rows;
}
export function daysOverdue(dueDate: Date, today = new Date()) {
  const d = new Date(dueDate); d.setHours(0, 0, 0, 0);
  const t = new Date(today); t.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((t.getTime() - d.getTime()) / 86400000));
}
export function calcPenalty(total: number, penaltyDailyPct: number, days: number) {
  if (days <= 0) return 0;
  return round2(total * (penaltyDailyPct / 100) * days);
}
export function calcAccruedPenalty(
  baseAmount: number,
  penaltyDailyPct: number,
  dueDate: Date,
  graceDays: number,
  asOf = new Date(),
  basePayments: BasePaymentEvent[] = [],
) {
  if (baseAmount <= 0 || penaltyDailyPct <= 0) return 0;
  let cursor = addCalendarDays(dueDate, Math.max(0, graceDays));
  const endDate = calendarDate(asOf);
  if (endDate <= cursor) return 0;

  let outstandingBase = baseAmount;
  let accrued = 0;
  const events = [...basePayments]
    .filter((event) => event.amount > 0 && calendarDate(event.paidAt) <= endDate)
    .sort((left, right) => left.paidAt.getTime() - right.paidAt.getTime());

  for (const event of events) {
    const eventDate = calendarDate(event.paidAt);
    const accrualEnd = eventDate < endDate ? eventDate : endDate;
    if (accrualEnd > cursor && outstandingBase > 0) {
      const days = Math.floor((accrualEnd.getTime() - cursor.getTime()) / 86400000);
      accrued += outstandingBase * (penaltyDailyPct / 100) * days;
    }
    outstandingBase = Math.max(0, outstandingBase - event.amount);
    if (eventDate > cursor) cursor = eventDate;
  }

  if (endDate > cursor && outstandingBase > 0) {
    const days = Math.floor((endDate.getTime() - cursor.getTime()) / 86400000);
    accrued += outstandingBase * (penaltyDailyPct / 100) * days;
  }
  return round2(accrued);
}
export function calculateInstallmentBalance(input: InstallmentBalanceInput) {
  const asOf = input.asOf ?? new Date();
  const baseBalance = round2(Math.max(0, input.total - input.basePaid));
  const penaltyAsOf = baseBalance === 0 && input.paidDate ? input.paidDate : asOf;
  const accruedPenalty = calcAccruedPenalty(
    input.total, input.penaltyDailyPct, input.dueDate, input.graceDays, penaltyAsOf, input.basePayments,
  );
  const penaltyBalance = round2(Math.max(0, accruedPenalty - input.penaltyPaid - input.penaltyForgiven));
  const lateDays = Math.max(0, daysOverdue(input.dueDate, asOf) - input.graceDays);
  return {
    baseBalance,
    accruedPenalty,
    penaltyBalance,
    totalBalance: round2(baseBalance + penaltyBalance),
    lateDays,
    isPaid: baseBalance === 0 && penaltyBalance === 0,
  };
}
export function round2(n: number) { return Math.round((n + Number.EPSILON) * 100) / 100; }

export const CURRENCIES: Record<string, { label: string; symbol: string; locale: string }> = {
  USD: { label: "Dólares (USD)", symbol: "$", locale: "en-US" },
  VES: { label: "Bolívares (VES)", symbol: "Bs.", locale: "es-VE" },
  ARS: { label: "Pesos (ARS)", symbol: "$", locale: "es-AR" },
};
export function fmtMoney(amount: number | string, currency: string) {
  const c = CURRENCIES[currency] || CURRENCIES.USD;
  const n = typeof amount === "string" ? Number(amount) : amount;
  return `${c.symbol} ${n.toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export function fmtDate(d: string | Date | null) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
}
