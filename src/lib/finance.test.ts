import assert from "node:assert/strict";
import test from "node:test";
import { buildSchedule, calcAccruedPenalty, calculateInstallmentBalance } from "./finance";

test("monthly schedule starts on the configured day after the minimum wait", () => {
  const schedule = buildSchedule(1200, 0, 2, 10, new Date(2026, 0, 1), "monthly", 40);
  assert.equal(schedule[0].dueDate.getTime(), new Date(2026, 1, 10).getTime());
  assert.equal(schedule[1].dueDate.getTime(), new Date(2026, 2, 10).getTime());
});

test("monthly due dates clamp to the final day of shorter months", () => {
  const schedule = buildSchedule(1200, 0, 2, 31, new Date(2026, 0, 1), "monthly", 40);
  assert.equal(schedule[0].dueDate.getTime(), new Date(2026, 1, 28).getTime());
  assert.equal(schedule[1].dueDate.getTime(), new Date(2026, 2, 31).getTime());
});

test("biweekly schedule alternates between the 15th and month end", () => {
  const schedule = buildSchedule(2400, 0, 4, 10, new Date(2026, 0, 1), "biweekly", 15);
  assert.deepEqual(schedule.map((row) => [row.dueDate.getMonth(), row.dueDate.getDate()]), [
    [0, 31], [1, 15], [1, 28], [2, 15],
  ]);
});

test("biweekly installments use the configured per-installment rate", () => {
  const schedule = buildSchedule(100, 24, 2, 10, new Date(2026, 0, 1), "biweekly", 15, 10);
  assert.equal(schedule[0].interest, 10);
});

test("daily penalty starts after grace and decreases after base payments", () => {
  const penalty = calcAccruedPenalty(
    1000,
    0.1,
    new Date(2026, 0, 1),
    2,
    new Date(2026, 0, 10),
    [{ amount: 500, paidAt: new Date(2026, 0, 6) }],
  );
  assert.equal(penalty, 5);
});

test("a fully settled base with forgiven accrued penalty is paid", () => {
  const balance = calculateInstallmentBalance({
    total: 100, basePaid: 100, penaltyPaid: 0, penaltyForgiven: 0.2,
    penaltyDailyPct: 0.1, dueDate: new Date(2026, 0, 1), graceDays: 0,
    basePayments: [{ amount: 100, paidAt: new Date(2026, 0, 3) }],
    asOf: new Date(2026, 0, 10), paidDate: new Date(2026, 0, 3),
  });
  assert.equal(balance.baseBalance, 0);
  assert.equal(balance.penaltyBalance, 0);
  assert.equal(balance.isPaid, true);
});