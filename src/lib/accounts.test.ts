import assert from "node:assert/strict";
import test from "node:test";
import { accountHistory, centsToMoney, moneyToCents, parseMovementDate, validateOperatingAccount } from "./accounts";

test("los montos se procesan en centavos sin aceptar valores inválidos", () => {
  assert.equal(moneyToCents("123.45"), 12345);
  assert.equal(moneyToCents("0.10"), 10);
  for (const value of [null, true, "", "-1", "1.234", "1e3", "Infinity"]) assert.equal(moneyToCents(value), null);
  assert.equal(centsToMoney(10 + 20), "0.30");
  assert.equal(centsToMoney(100 - 250), "-1.50");
});

test("solo las cuentas activas de la misma moneda pueden operar", () => {
  assert.ok(validateOperatingAccount(undefined, "USD"));
  assert.ok(validateOperatingAccount({ isActive: false, currency: "USD" }, "USD"));
  assert.ok(validateOperatingAccount({ isActive: true, currency: "ARS" }, "USD"));
  assert.equal(validateOperatingAccount({ isActive: true, currency: "USD" }, "USD"), null);
});

test("la fecha del movimiento es obligatoria y debe existir", () => {
  assert.equal(parseMovementDate("2026-12-29")?.toISOString(), "2026-12-29T12:00:00.000Z");
  for (const value of [undefined, "", "2026-02-30", "29/12/2026"]) assert.equal(parseMovementDate(value), null);
});

const movements = [
  { id: 4, direction: "ingreso", amount: "25.10", occurredAt: "2026-12-31T23:59:59Z", source: "cobro" },
  { id: 2, direction: "egreso", amount: "80.00", occurredAt: "2026-12-29T12:00:00Z", source: "desembolso" },
  { id: 1, direction: "ingreso", amount: "100.00", occurredAt: "2026-12-28T12:00:00Z", source: "manual" },
  { id: 3, direction: "egreso", amount: "30.20", occurredAt: "2026-12-29T12:00:00Z", source: "manual" },
];

test("el saldo histórico suma cobros y resta salidas y desembolsos en orden de fecha e id", () => {
  const history = accountHistory(movements);
  assert.equal(history.balance, "14.90");
  assert.equal(history.openingBalance, "0.00");
  assert.equal(history.closingBalance, "14.90");
  assert.deepEqual(history.movements.map(({ id, balance }) => [id, balance]), [[4, "14.90"], [3, "-10.20"], [2, "20.00"], [1, "100.00"]]);
  assert.equal(movements[0].id, 4);
});

test("filtrar fechas conserva el saldo anterior e incluye ambos días completos", () => {
  const history = accountHistory(movements, "2026-12-29", "2026-12-29");
  assert.equal(history.openingBalance, "100.00");
  assert.equal(history.closingBalance, "-10.20");
  assert.equal(history.balance, "14.90");
  assert.deepEqual(history.movements.map(({ balance }) => balance), ["-10.20", "20.00"]);
  assert.equal(accountHistory(movements, "", "2026-12-31").movements.length, 4);
  assert.equal(accountHistory(movements, "2026-12-31").openingBalance, "-10.20");
});

test("los rangos sin movimientos mantienen el saldo y rechazan fechas inválidas", () => {
  const history = accountHistory(movements, "2026-12-30", "2026-12-30");
  assert.deepEqual(history.movements, []);
  assert.equal(history.openingBalance, "-10.20");
  assert.equal(history.closingBalance, "-10.20");
  assert.equal(accountHistory([]).balance, "0.00");
  assert.throws(() => accountHistory(movements, "2026-12-31", "2026-12-29"));
  assert.throws(() => accountHistory(movements, "2026-02-30"));
});