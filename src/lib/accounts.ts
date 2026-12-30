export function moneyToCents(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function centsToMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}

export function validateOperatingAccount(
  account: { isActive: boolean; currency: string } | undefined,
  currency: string,
): string | null {
  if (!account) return "Seleccioná una cuenta válida";
  if (!account.isActive) return "La cuenta está inactiva";
  if (account.currency !== currency) return "La moneda de la cuenta debe coincidir con la del crédito";
  return null;
}

export function parseMovementDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

export function accountHistory<T extends { id: number; direction: string; amount: string; occurredAt: Date | string }>(
  movements: T[], from = "", to = "",
) {
  if ((from && !parseMovementDate(from)) || (to && !parseMovementDate(to)) || (from && to && from > to)) {
    throw new Error("El rango de fechas es inválido: desde no puede ser posterior a hasta");
  }
  const chronological = [...movements].sort((left, right) =>
    new Date(left.occurredAt).getTime() - new Date(right.occurredAt).getTime() || left.id - right.id);
  let balance = 0;
  let openingBalance = 0;
  let closingBalance = 0;
  const history: (T & { balance: string })[] = [];
  for (const movement of chronological) {
    const cents = moneyToCents(movement.amount);
    if (cents === null || !["ingreso", "egreso"].includes(movement.direction)) throw new Error("Movimiento inválido");
    balance += movement.direction === "ingreso" ? cents : -cents;
    const date = new Date(movement.occurredAt).toISOString().slice(0, 10);
    if (from && date < from) openingBalance = balance;
    if (!to || date <= to) closingBalance = balance;
    if ((!from || date >= from) && (!to || date <= to)) history.push({ ...movement, balance: centsToMoney(balance) });
  }
  return {
    movements: history.reverse(), balance: centsToMoney(balance),
    openingBalance: centsToMoney(openingBalance), closingBalance: centsToMoney(closingBalance),
  };
}