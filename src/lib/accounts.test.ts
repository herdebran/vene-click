import assert from "node:assert/strict";
import test from "node:test";
import { centsToMoney, moneyToCents, parseMovementDate, validateOperatingAccount } from "./accounts";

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