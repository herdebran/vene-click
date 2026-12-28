// Motor financiero: sistema francés + punitorio diario por mora
export function monthlyRateFromAnnual(annualPct: number) {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}
export function calcInstallment(principal: number, annualPct: number, months: number) {
  const i = monthlyRateFromAnnual(annualPct);
  if (i <= 0) return principal / months;
  return (principal * i) / (1 - Math.pow(1 + i, -months));
}
export function buildSchedule(principal: number, annualPct: number, months: number, dueDay: number, startDate: Date) {
  const i = monthlyRateFromAnnual(annualPct);
  const pmt = calcInstallment(principal, annualPct, months);
  let balance = principal;
  const rows: { number: number; dueDate: Date; principal: number; interest: number; total: number }[] = [];
  // Primera fecha de vencimiento: próximo día `dueDay` posterior a startDate
  let due = new Date(startDate);
  due.setDate(dueDay);
  if (due <= startDate) due.setMonth(due.getMonth() + 1);
  for (let n = 1; n <= months; n++) {
    const interest = balance * i;
    let princ = pmt - interest;
    if (n === months) princ = balance;
    const total = princ + interest;
    rows.push({ number: n, dueDate: new Date(due), principal: round2(princ), interest: round2(interest), total: round2(total) });
    balance -= princ;
    due.setMonth(due.getMonth() + 1);
    due.setDate(dueDay);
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
